# SATP Inspector demo guide

A reproducible walkthrough of the inspector: its built-in demo mode, and
real protocol transfers watched live in the UI. Everything runs on one
machine; no cloud services and no `.env` wiring are required.

The companion pages cover the details this guide skips: [setup and
configuration](./satp-inspector.md) (including the trust model) and the
[ledger browser setup](../setup.md) for the config store.

## Demo A: demo mode, built into the app

The inspector's toolbar has a **Live data | Demo** switch. **Demo** shows
a bundled example without contacting anything: two gateways of the same
transfers - the origin (SATP client side) and its counterparty (SATP server
side), each logging the messages of its own side - and three sessions with
now-relative timestamps:

- a completed Besu→Fabric transfer with verified lock/mint/burn proofs on
  both gateways,
- an in-progress transfer where the destination is one stage behind,
- a failed Ethereum→Polygon transfer (SATP error `err_2.2.8`, rollback)
  whose destination gateway is not part of the demo.

Outside demo mode the inspector only shows real data from the gateways you
configured.

```sh
# From the repository root - two commands, no .env needed:
docker compose -f tools/docker/ledger-browser-config-postgrest/docker-compose.yml up -d
corepack yarn workspace @hyperledger-cacti/cacti-ledger-browser start     # → http://localhost:3001
```

Open the preloaded **SATP Inspector** (it has no gateway yet, so it shows
the "Add your first SATP gateway" screen) and click **Try demo mode**. What
to look at, in order:

1. **Toolbar** — the **Live data | Demo** switch, the active and
   counterparty gateway selectors, live polling controls (pause/resume,
   refresh every 3/5/10/30 s, refresh now) and **Manage gateways** (read-only
   in demo mode).
2. **Sessions** — sessions from both gateways, merged: the "Seen on" column
   shows which gateways know each session. KPI cards (Total / In progress /
   Completed / Failed / Rollbacks) double as outcome filters; search filters
   across every row field (try `fabric`, `polygon`, `0x`); column headers
   sort. Rows are keyboard operable (Tab, Enter).
3. **Session detail** (click the completed session) — the cross-gateway card
   (both sides settled, per-gateway stage/status, pick whose timeline to
   show), signature-verified proofs, value moved on each ledger, last
   transition, audit timeline and **Export audit bundle** (a
   schema-versioned JSON with the original data of the selected gateway).
4. **Session detail** (the failed session) — the failure analysis: failed
   stage and step, error class and SATP error code with its registry
   description, and a retry outlook. The session is seen on 1 of 2 gateways.
5. **Messages** — click a message to inspect the session state recorded
   with it, field by field (hashes, signatures and claims highlighted as
   evidence) or raw.
6. **Overview** — aggregate metrics need a Prometheus server, so they stay
   empty in demo mode; the real gateway stack provides one (see Demo C).

Switch back to **Live data** at any time: your own gateways and selections
are untouched by demo mode.

## Demo B: real transfers, watched live

The plugin's dockerized E2E suite executes genuine SATP transfers: Besu
and Go-Ethereum test ledgers run in containers, the gateways run as local
processes (gateway 1 exposes its OAPI on host port **4010**, gateway 2 on
**4110**), and sessions progress through the protocol stages in real time.

```sh
# Terminal 1 (from the repository root; budget 30-60 minutes including
# the first gateway image build):
corepack yarn workspace @hyperledger-cacti/cactus-plugin-satp-hermes \
  test:integration:docker-local

# Terminal 2 - while the suite runs:
corepack yarn workspace @hyperledger-cacti/cacti-ledger-browser start
```

In the UI: **Add Application → SATP Inspector** with the options
`{"gatewayUrl": "http://localhost:4010", "counterpartyGatewayUrl": "http://localhost:4110"}`
(or add the second gateway later with **Manage gateways**). Sessions appear
as the suite creates them, merged across both gateways, and the
timeline/KPIs update on every poll (10 s by default, adjustable in the
toolbar). Each session page shows both gateways' view of the transfer.

The suite tears its gateways and ledgers down when it finishes, so these
sessions exist only during the run - that is inherent to the test harness,
not a UI limitation.

## Demo C: a persistent real gateway

The plugin's compose stack runs a persistent gateway (REST published on
host **3012**) plus Grafana (3000) and Prometheus (9090). The gateway's
example configuration also needs an Ethereum test network, or it does not
start:

```sh
docker run -d --rm --name satp-ethereum-ledger -p 127.0.0.1:8545:8545 \
  --entrypoint anvil ghcr.io/foundry-rs/foundry:v1.5.1 --host 0.0.0.0
docker compose --project-directory ./packages/cactus-plugin-satp-hermes \
  -f ./packages/cactus-plugin-satp-hermes/docker-compose-satp.yml up -d
curl http://localhost:3012/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/healthcheck
# → {"status":"AVAILABLE"}
```

Point an instance at `http://localhost:3012` (and
`http://localhost:9090` for the Overview metrics). The gateway serves
health, supported ledgers and any sessions created against it; demo mode
is the zero-effort stand-in when you do not need a real gateway.

## Restarting the machine

- The slim profile's containers auto-start with Docker Desktop
  (`restart: unless-stopped`); the dev server does not - start it with the
  Demo A command. The seeded instance and any instances you added live in
  the store's database volume and survive restarts.
- The plugin gateway compose has no restart policy; repeat the Demo C
  command after a reboot if you need it.

## Troubleshooting

| Symptom | Cause and fix |
|---------|---------------|
| **Connection Error** dialog and a banner above the page | The app configuration store (default `http://localhost:8000`) is unreachable. The shell stays usable: dismiss the dialog (the banner keeps **Retry** and **Details**), start the store with `docker compose -f tools/docker/ledger-browser-config-postgrest/docker-compose.yml up -d` and press **Retry**, or use **Change connection** to point this browser at another store. |
| Port 8000 refuses to bind | The Supabase `all-in-one` container conflicts with the slim profile - run one backend, not both (`docker start supabase_all_in_one_gui` to switch back). |
| Store requests fail with a CORS error | The slim store only answers the ledger browser's own origins (`localhost` / `127.0.0.1` on ports 3001, 4173 and 8080). Serving the browser elsewhere? Set `LEDGER_BROWSER_ALLOWED_HOSTS` (a `host:port` regex) when starting the compose. |
| Containers vanish after a Docker restart | Should not happen since the restart policy; if it does, re-run the Demo A compose command (the database volume survives). |
| Store URL shows a placeholder like `__SUPABSE_URL__` | A stale `.env` from an old template. The resolver now rejects non-URL values with a console warning and falls back to the local default - the line is inert; you can delete the `.env`. |
| Gateway shows "not reachable" with a setup-guide link | Expected when no gateway runs at the configured URL; polling backs off (up to 5 min) instead of hammering. Start a gateway or reconfigure the instance. |

## Cleaning up

```sh
# Stop the slim profile (keeps the database volume):
docker compose -f tools/docker/ledger-browser-config-postgrest/docker-compose.yml down
# ...and reset the store to the freshly-seeded state:
docker compose -f tools/docker/ledger-browser-config-postgrest/docker-compose.yml down -v
```
