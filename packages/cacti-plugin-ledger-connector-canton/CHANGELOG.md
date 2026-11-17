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

## 3.0.1 (2026-10-12)

### Features

- Add the initial Canton ledger connector with authenticated Daml transaction
  submission, active-contract queries, party discovery, generated OpenAPI
  clients, and Canton LocalNet integration coverage.
