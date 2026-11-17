# Hyperledger Cacti Canton Connector

This package connects Hyperledger Cacti to a Canton JSON Ledger API by using
the official `@canton-network/wallet-sdk`.

The initial connector supports:

- submitting Daml create, exercise, and create-and-exercise commands for a
  Canton-hosted party;
- listing parties available to the authenticated Ledger API user;
- querying the active contract set with party, template, and interface
  filters.

The API surface is documented in the
[OpenAPI specification][package-doc-src-main-json-openapi-json]. A generated
TypeScript Axios client is available at
[src/main/typescript/generated/openapi/typescript-axios/][package-doc-src-main-typescript-generated-openapi-typescript-axios].

## Requirements

Node.js 20.20.0 or later. SDK packages are direct dependencies and use static
imports in an ESM bridge. Node's synchronous `require(ESM)` loads that bridge
from the CommonJS connector; no dynamic imports are used. This avoids a defect
in the SDK's CommonJS build while retaining the repository's CommonJS package
interface. The TypeScript build emits the bridge alongside the adapter, and
the Node bundles use that emitted bridge. When running tests with Jest, use the
repository's `NODE_OPTIONS=--experimental-vm-modules` setting.

SDK dependencies are pinned together to tested versions. The authenticated-user
fallback checks the structured `INVALID_TOKEN` code, then asks the participant
to resolve the token's user ID. It does not depend on error-message wording or
invent an authenticated user from decoded token claims. Unknown error shapes
propagate through sanitized error handling. Dependency upgrades must rerun the
real SDK and LocalNet tests before the pins change.

## Configuration

The connector requires a Canton JSON Ledger API URL, Ledger API
authentication, and an explicit party policy. The authentication settings are
a service credential and must come from secure application configuration.

- `ledgerClientUrl` must use `https:` because the credential is sent to it.
  URLs with embedded credentials or other protocols are rejected. For local
  development only, such as Canton LocalNet, `allowInsecureLoopbackHttp: true`
  allows `http:` to `localhost`, `127.0.0.0/8`, or `[::1]`. Remote plaintext
  HTTP is always rejected.
- `auth` is one of `static` (a fixed token), `self_signed` (development
  only), or `client_credentials` (OAuth). For `client_credentials`,
  `configUrl` follows the same HTTPS rule. The discovered `token_endpoint`
  must use the same trusted origin as `configUrl`; configure
  `allowedTokenEndpointOrigins` when a trusted identity provider deliberately
  hosts its token endpoint on another HTTPS origin. The connector validates
  the endpoint before sending the non-empty client secret. Optional `scope`
  and `audience` values must be strings; empty values are treated as omitted.
- Exactly one of `allowedPartyIds` and `allowAllParties: true` is required. See
  [Security boundary](#security-boundary).

The connector snapshots its validated URL, credentials, and transport policy,
so changing those values in the options object after construction does not
change where or how the connector sends credentials.

```typescript
import { PluginRegistry } from "@hyperledger-cacti/cactus-core";
import { PluginLedgerConnectorCanton } from "@hyperledger-cacti/cacti-plugin-ledger-connector-canton";

// Select a party for which the configured ledger user has CanActAs.
const partyId = process.env.CANTON_ACT_AS_PARTY_ID;
if (!partyId) {
  throw new Error("CANTON_ACT_AS_PARTY_ID is required");
}

const connector = new PluginLedgerConnectorCanton({
  instanceId: "canton-connector",
  pluginRegistry: new PluginRegistry(),
  ledgerClientUrl: "https://canton-participant.example.com",
  auth: {
    method: "static",
    token: process.env.CANTON_LEDGER_API_TOKEN ?? "",
  },
  allowedPartyIds: [partyId],
  operationTimeoutMs: 60_000,
});

const { parties } = await connector.listParties();
console.log("Allowed parties visible to this ledger user:", parties);

// Derive the command ID from your own business identifier and persist it
// before submitting, so that a retry reuses the same value.
await connector.transact({
  partyId,
  commandId: "asset-order-42-create",
  commands: [
    {
      CreateCommand: {
        templateId: "#package:Module:Template",
        createArguments: { owner: partyId },
      },
    },
  ],
});

const { contracts, activeAtOffset, limitReached } =
  await connector.getActiveContracts({
    parties: [partyId],
    templateIds: ["#package:Module:Template"],
  });
```

Commands may reference templates by package name
(`#package-name:Module:Template`). Active contracts are returned with the
ledger's resolved template ID, which uses the package ID
(`<package-id>:Module:Template`). Daml values use the JSON Ledger API
encoding, in which `null` represents an empty `Optional`.

`listParties()` reports the allowed parties that are visible or otherwise
accessible to the authenticated ledger user. Depending on that user's Canton
rights, the result can include read-only parties. A party used by
`transact()` must have `CanActAs` authorization.

## Active-contract queries

Each query makes one Ledger API request at a single ledger offset. The
response contains:

- `contracts`: the matching active contracts. For an interface query, each
  contract includes its `interfaceViews`. The created-event blob is not
  returned.
- `activeAtOffset`: the offset of the snapshot, either the requested `offset`
  or the ledger end at the time of the query. Continue from it by passing it
  as `lastSeenOffset` to `watchBlocksV1()`.
- `limitReached`: `true` when the ledger returned `limit` entries, so more
  contracts may match.

`limit` defaults to 100, or to the configured `maxActiveContractLimit` when
that value is lower. The Canton JSON Ledger API answers a list query with
HTTP 413 when more results match than its `http-list-max-elements-limit`
(Canton default 200), and it ignores a larger `limit`. The connector therefore
rejects a `limit` above `maxActiveContractLimit`, which defaults to 200 and
can be raised to 1000. Set it to at most the participant's configured limit.
If the participant still rejects a query, the connector answers HTTP 413 with
`cantonErrorCode: "JSON_API_MAXIMUM_LIST_ELEMENTS_NUMBER_REACHED"`.

## DAR deployment

`deployContract()` (REST: `deploy-dar`) uploads a DAR to the participant,
vets its packages, and returns the main package ID. The caller supplies that
ID, which Daml tooling reports for a built DAR:

```shell
dpm damlc inspect-dar --json my-model-1.0.0.dar | jq -r .main_package_id
```

```typescript
const { packageId } = await connector.deployContract({
  darBase64: readFileSync("my-model-1.0.0.dar").toString("base64"),
  packageId: mainPackageId,
});
// Commands can then pin the deployed package with
// `${packageId}:Module:Template`.
```

Active-contract filters take the package name
(`#package-name:Module:Template`); the contracts they return carry the
template ID resolved to the package ID.

The Ledger API upload response does not contain the package ID, and the
Wallet SDK's upload takes it as an input, so the connector does the same.
Before uploading, it reads only the DAR's `META-INF/MANIFEST.MF` and answers
HTTP 400 unless `packageId` is the one in the manifest's `Main-Dalf`, which
damlc names `<name>-<version>-<packageId>.dalf`. This stops a dependency
bundled in the DAR, or a package deployed earlier, from being reported as
the DAR's main package. The participant validates the rest of the archive.

After the upload, the connector confirms through the Ledger API
(`POST /v2/package-vetting/list`) that this participant has vetted the
package now, on `synchronizerId` when one is given and otherwise on any of
its synchronizers. Vetting counts only while the connector's clock is inside
its validity interval (`validFromInclusive`, `validUntilExclusive`). The
connector answers HTTP 409 when the package is not vetted, for example
because a different package with the same name and version is already
vetted, and HTTP 503 when vetting cannot be confirmed yet: the participant's
answer is too long, or the vetting starts later. Uploading the same DAR again
is idempotent.

A Wallet SDK injected through `walletSdkFactory` may leave out
`ledger.dar` and `packages`, which only deployment uses; `deployContract()`
then fails with HTTP 501.

The Canton user of the connector must have the `participant_admin` right.
Decoded DARs are limited to `maxDarBytes` (default 16 MiB, maximum 32 MiB).
REST callers send the DAR base64-encoded, at 4/3 of its size, and the Cacti
API server (`cactus-cmd-api-server`) parses JSON bodies up to 50 MB, so the
maximum fits through it; a custom server needs a JSON body limit of at least
4/3 of `maxDarBytes`. At most `maxConcurrentDeployments` deployments
(default 2, maximum 8) run at once, and further requests fail with HTTP 503
before their DAR is decoded. A deployment keeps its slot until its upload
settles, even after the request times out, because the Wallet SDK cannot
cancel an upload; this bounds the memory that deployments hold.

## Watching ledger transactions

`CantonApiClient.watchBlocksV1()` streams the transactions of the requested
parties over the API server's socket.io connection. Each message is one
transaction with its offset and its `created` and `archived` events:

```typescript
const subscription = apiClient
  .watchBlocksV1({
    parties: [partyId],
    templateIds: ["#my-model:Main:Asset"],
    lastSeenOffset, // optional; defaults to the ledger end
  })
  .subscribe({
    next: ({ offset, events }) => handle(offset, events),
    error: (error) =>
      error instanceof WatchBlocksV1DisconnectedError
        ? resubscribe(error.lastSeenOffset)
        : report(error), // a WatchBlocksV1Error with statusCode and message
  });
```

The client does not reconnect by itself, because resending the original
options would skip or repeat transactions. If the socket disconnects, the
observable errors with a `WatchBlocksV1DisconnectedError`; subscribe again
with its `lastSeenOffset` (the last offset received, or the one the stream
started from) to resume. To resume without gaps even before the first
transaction, start from a known offset, such as the `activeAtOffset` of an
active-contract query. A `lastSeenOffset` after the ledger end is rejected
with HTTP 400. The socket connects on the first subscription; all
subscribers of one `watchBlocksV1()` observable share it, and it closes when
the last of them unsubscribes.

The connector polls the Ledger API update stream (`POST /v2/updates`) every
`watchBlocksPollIntervalMs` (default 1000 ms) once it has caught up, and
reads at most `maxActiveContractLimit` updates per request, so each request
stays within the participant's `http-list-max-elements-limit`. TypeScript
callers can page the same stream with `connector.readUpdates()`.

The same party policy, scope and error sanitization as the REST endpoints
apply. A failure is sent once as `WatchBlocksV1.Error`, with the HTTP status
the REST request would have returned, and ends the subscription; connector
shutdown ends open subscriptions with HTTP 503. A socket has at most one
subscription, and subscribing again replaces it.

## Errors

Connector validation errors are returned as HTTP 400, 403, or 413. Rejections
from the Canton ledger are translated by their gRPC status, and the response
includes Canton's error code as `cantonErrorCode`, for example:

| Canton result                                        | HTTP |
| ---------------------------------------------------- | ---- |
| invalid argument, offset out of range                | 400  |
| permission denied                                    | 403  |
| resource not found                                   | 404  |
| already exists (`DUPLICATE_COMMAND`), state conflict | 409  |
| aborted, unavailable, resource exhausted             | 503  |
| deadline exceeded                                    | 504  |
| unauthenticated, other failures                      | 502  |

Ledger error causes and context can contain party, contract, or credential
data and are never returned or logged. Other upstream failures are reported as
HTTP 502 `Canton ledger operation failed.` The OpenAPI request validator
reports schema violations as an array of errors.

## Security boundary

The Ledger API credential is a service credential shared by every request
handled by this connector instance. The application hosting the connector
must authenticate callers with JWTs and populate their Cacti authorization
scopes; without that, the protected operations answer HTTP 401 or 403. The
REST operations require these distinct scopes:

- `write:canton-transactions` for submitting commands;
- `read:canton-contracts` for active-contract queries and WatchBlocksV1
  subscriptions, whose socket must carry a JWT the API server verified;
- `read:canton-parties` for party discovery;
- `deploy:canton-packages` for DAR deployment, which changes the Daml code
  available to every party on the participant.

The OpenAPI specification endpoint requires no scope, as in other Cacti
plugins.

The party policy is a second boundary on top of those scopes and the rights
of the Canton service credential. With `allowedPartyIds`, transactions and
contract queries for any other party, including every `readAs` party, are
rejected with HTTP 403 before the command payload is inspected, and party list
results are filtered. An empty array denies every party. Setting
`allowAllParties` to `true` lets every caller with the relevant scope act or
read as any party the service user has rights for, so use it only when all
callers are equally trusted.

Party IDs are opaque, case-sensitive ledger identities. The connector preserves
them exactly: it rejects surrounding whitespace in the configured allowlist and
in requested parties, rather than trimming or changing case during authorization.

All callers share one Canton user, so command deduplication is shared too: a
`commandId` already used for the same party by any caller is rejected with
HTTP 409. Namespace command IDs per client when several clients share a
connector.

Each Wallet SDK operation has a configurable timeout, which defaults to 60
seconds and can be set up to 300 seconds. The Wallet SDK 1.5.3 methods used by
this connector do not accept an abort signal, so the timeout bounds the Cacti
request but cannot cancel an upstream operation already in progress. Such
abandoned operations keep counting against `maxInFlightOperations` (default
64, maximum 1024) until they actually settle; requests beyond that limit fail
with HTTP 503 instead of accumulating unbounded sockets and payloads.
`shutdown()` is terminal: it rejects new ledger work with HTTP 503 and waits up
to `operationTimeoutMs` for pending operations to settle.
It then disposes the factory-owned SDK provider and authentication resources.
Initialization that finishes after shutdown or its deadline is disposed too;
concurrent shutdown calls share the same cleanup. Injected SDK adapters may
provide `dispose()` to release their own resources.

OAuth discovery and token requests are made directly by the connector, so
they share one abortable `operationTimeoutMs` deadline. Each response is read
incrementally and limited to 64 KiB. This prevents stalled or oversized
identity-provider responses from retaining an operation slot or consuming
unbounded memory.

Command batches are limited to 100 commands, identifier/filter lists to 100
entries, identifiers to 1024 characters, and serialized command payloads to
1 MiB and 64 nesting levels. Oversized payloads are rejected without
traversing or serializing all of them. The API server's own body-size limit
still applies to parsing the request.

The connector gives the Wallet SDK's ledger client and token provider a
logger that forwards only the severity of each entry to Cacti's logger, so SDK
log messages and their context are never written out.

## Retries and idempotency

`commandId` is required. A transaction timeout (HTTP 504) means that the
final ledger outcome is unknown, because the upstream submission cannot be
cancelled and may still commit. To retry safely, resubmit with the same
`commandId`: Canton's command deduplication then rejects the retry with HTTP
409 (`DUPLICATE_COMMAND`) if the original submission committed within the
participant's deduplication period, instead of committing it twice. Do not
generate a new `commandId` for a retry, and do not retry after the
deduplication period has elapsed without first checking the ledger, for
example with `getActiveContracts()`.

The connector uses participant-hosted signing through the Wallet SDK.
External signing is planned as a separate increment.

## TestNet integration

See [TestNet setup and opt-in integration tests](https://github.com/hyperledger-cacti/cacti/blob/main/packages/cacti-plugin-ledger-connector-canton/docs/testnet.md) for
participant onboarding, synchronizer connectivity, Ledger API credentials,
test funds, and the smoke-test configuration. Live TestNet tests require
operator-provided access and are skipped in ordinary CI.

The test DAR lives in `src/test/daml/asset`, next to its Daml source and
`cacti-canton-test-asset.json`, which records its main package ID. Rebuild
both with `yarn build:test-dar`; this requires the Daml package manager
(`dpm`) with the SDK version pinned in `daml.yaml`.

## Contributing

We welcome contributions to Hyperledger Cacti in many forms, and there's
always plenty to do. Please review [CONTRIBUTING.md][package-doc-contributing-md]
to get started.

## License

This distribution is published under the Apache License Version 2.0 found in
the [LICENSE][package-doc-license] file.

[package-doc-src-main-json-openapi-json]: ./src/main/json/openapi.json
[package-doc-src-main-typescript-generated-openapi-typescript-axios]: ./src/main/typescript/generated/openapi/typescript-axios/
[package-doc-contributing-md]: ../../CONTRIBUTING.md
[package-doc-license]: ../../LICENSE
