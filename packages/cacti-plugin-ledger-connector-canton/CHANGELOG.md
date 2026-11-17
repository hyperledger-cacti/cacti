# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit
guidelines.

## [Unreleased]

### Features

- Add DAR deployment: `deployContract()` and the `deploy-dar` REST endpoint
  (`deployDarV1`) upload a DAR through the Wallet SDK and return its main
  package ID. Callers pass that `packageId`, which must match the DAR
  manifest's `Main-Dalf`; the connector then confirms through the Ledger API
  that the package is vetted now. The endpoint requires the new
  `deploy:canton-packages` scope, and the new `maxDarBytes` (default 16 MiB,
  maximum 32 MiB) and `maxConcurrentDeployments` (default 2, maximum 8)
  options bound DAR size and memory. `ICantonWalletSdk` gains optional
  `ledger.dar` and `packages` members, so existing injected SDKs keep
  working; without them, deployment fails with HTTP 501.
- Add WatchBlocksV1: `CantonApiClient.watchBlocksV1()` streams the requested
  parties' transactions (created and archived events, with their offsets)
  over socket.io, and `connector.readUpdates()` pages the same Ledger API
  update stream (`POST /v2/updates`). Subscriptions need the
  `read:canton-contracts` scope and follow the connector's party policy. The
  new `watchBlocksPollIntervalMs` option (default 1000 ms) sets how often an
  idle subscription polls. A `lastSeenOffset` after the ledger end is
  rejected with HTTP 400. The client does not reconnect by itself: a dropped
  socket ends the stream with a `WatchBlocksV1DisconnectedError` whose
  `lastSeenOffset` resumes it. `ICantonWalletSdk` gains an optional
  `updates` member; without it, update reads fail with HTTP 501.

## 3.0.1 (2026-10-12)

### Features

- Add the initial Canton ledger connector with authenticated Daml transaction
  submission, active-contract queries, party discovery, generated OpenAPI
  clients, and Canton LocalNet integration coverage.
