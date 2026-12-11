# Ledger Browser slim local backend (Postgres + PostgREST)

Zero-Supabase backend for local development of the Cacti Ledger Browser:
the app configuration store (`gui_app_config` / `plugin_status`), served
through the exact REST surface `supabase-js` expects.

| Container | Host port | Purpose |
|-----------|-----------|---------|
| `config-gateway` (nginx) | **127.0.0.1:8000** | publishes PostgREST under `/rest/v1/`, refusing browser requests from other websites |
| `config-api` (PostgREST) | — (internal) | REST API over the database |
| `config-db` (Postgres 16) | — (internal) | holds `gui_app_config` / `plugin_status`, **seeded with one SATP Inspector instance without gateways** |

## Run

From the repository root:

```sh
docker compose -f tools/docker/ledger-browser-config-postgrest/docker-compose.yml up -d
```

Then start the ledger browser — **no `.env` needed**: the built-in config
default points at `http://localhost:8000`, and this profile accepts any API
key (PostgREST runs without a JWT secret; every request is the
`ledger_browser` role):

```sh
corepack yarn workspace @hyperledger-cacti/cacti-ledger-browser start   # http://localhost:3001
```

The home page shows the preloaded **SATP Inspector** instance. Open it and
either add your SATP Hermes gateways (for the plugin's docker compose:
`http://localhost:3012`) or switch to **Demo** in the inspector's toolbar
for a bundled example of two gateways and three transfers. Demo data lives
in the app itself; outside demo mode the inspector only shows real data.

## Security model

This is a single-operator, local profile: the store has no authentication
and the browser writes to it (adding and configuring apps). So:

- the store is published on **127.0.0.1 only**, and
- requests that carry an `Origin` header are refused (`403`) unless it is
  the ledger browser's own: `localhost` / `127.0.0.1` on ports **3001** (dev
  server), **4173** (`vite preview`) and **8080** (the Docker image). Web
  pages from other sites therefore cannot change the app configuration.
  CORS alone would only stop them from reading the response, not from
  submitting a form to the store.

Requests without an `Origin` header (`curl` and other command-line clients)
are accepted. The check is not authentication: anything that runs on this
machine can read and change the store.

Serving the browser on another host or port? Set `LEDGER_BROWSER_ALLOWED_HOSTS`
(a `host:port` regular expression) when starting the stack:

```sh
LEDGER_BROWSER_ALLOWED_HOSTS='(localhost|127\.0\.0\.1):(3001|5173)' \
  docker compose -f tools/docker/ledger-browser-config-postgrest/docker-compose.yml up -d
```

For a shared or remote deployment, use Supabase (Cloud or the `all-in-one`
container) with authentication and RLS instead.

## Notes

- Port 8000 conflicts with the Supabase `all-in-one` container — run one
  backend, not both. The all-in-one (or Supabase Cloud) remains the right
  choice when you need Studio, auth or RLS against Supabase roles.
- The seeded row lives in `init/01-init.sql` (`ON CONFLICT DO NOTHING`, so
  restarting keeps your edits; `docker compose down -v` resets everything).
- No RLS here: one role, localhost deployments. See
  `packages/cacti-ledger-browser/src/main/sql/schema.sql` for the
  Supabase-profile schema with roles and policies.
