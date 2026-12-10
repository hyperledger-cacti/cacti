# SATP Hermes Cross-Chain Transfer over Chainlink CCIP Lane (Proposed)

> **Status: Proposed Design Walkthrough (Refs #4785)**
>
> Chainlink CCIP routing, a CCIP `BridgeManager` leaf, and CCIP-specific proof capture are **proposed** extensions and are not yet implemented in `cactus-plugin-satp-hermes`. Today, `BridgeManager` constructs Besu, Ethereum, and Fabric leaves, and the gateway CLI does not consume a `satp.ccip` configuration block. The gateway configuration, REST endpoints, and request/response payloads below match the currently implemented SATP Hermes schemas, while CCIP-specific steps describe the target integration flow.

Part of Hyperledger Cacti SATP Hermes cross-chain bridge integration (Epic #4780).

---

## Proposed Architecture Overview

In a standard SATP transfer between heterogeneous ledgers, two gateways coordinate a 3-stage transfer lifecycle:

1. **Stage 1: Transfer Initialization** - Gateways establish a cryptographic session, agree on asset terms, and exchange public keys.
2. **Stage 2: Lock and Assertion** - The source gateway locks the asset in source escrow/token pool and dispatches cross-chain verification claims.
3. **Stage 3: Extinguish and Regeneration** - Once cross-chain finality and claim evidence are verified, the destination gateway mints/unlocks the asset to the beneficiary and closes the session.

In the proposed Chainlink CCIP lane integration, cross-chain message passing and token transfer would execute across the CCIP router and token pools, with SATP session proofs capturing the CCIP message lifecycle (`messageId`, commit store attestation, and execution receipts):

```mermaid
sequenceDiagram
    autonumber
    actor Client as Client / Asset Owner
    participant GW1 as Source Gateway (Hermes GW1)
    participant ChainA as Source Chain (CCIP Router & Pool)
    participant CCIP_DON as Chainlink CCIP DON & RMN
    participant ChainB as Destination Chain (CCIP Router & Pool)
    participant GW2 as Destination Gateway (Hermes GW2)

    Note over Client,GW2: Stage 1: Transfer Initialization
    Client->>GW1: POST /api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/transact
    GW1->>GW2: ConnectRPC: NewSessionRequest / PreSATPTransfer
    GW2-->>GW1: ConnectRPC: Signed Session Response

    Note over Client,GW2: Stage 2: Asset Lock & Proposed CCIP Dispatch
    GW1->>ChainA: Approve & lock tokens in TokenPool
    GW1->>ChainA: IRouterClient.ccipSend(destinationChainSelector, message) [Proposed]
    ChainA-->>GW1: Emit CCIPSendRequested(messageId, tokenAmounts, fees)
    GW1->>GW1: Persist Stage 2 SessionProof (with proposed CCIP messageId)
    GW1->>GW2: ConnectRPC: TransferProposalClaim

    Note over Client,GW2: Off-Chain Attestation & Finality (CCIP)
    CCIP_DON->>ChainB: Commit Merkle root of messages (CommitStore)
    CCIP_DON->>ChainB: RMN Blessing & Execute message
    ChainB->>ChainB: TokenPool mints/releases tokens to Beneficiary

    Note over Client,GW2: Stage 3: Verification & Session Close
    GW2->>ChainB: Query CCIP execution receipt & verify message status [Proposed]
    GW2->>GW1: ConnectRPC: CommitPreparationAssertion
    GW1->>GW2: ConnectRPC: CommitFinalAssertion (Signed JWS)
    GW2->>GW2: Finalize local SATP session state
    GW2-->>Client: Session status COMPLETED
```

---

## Proposed Evidence and Claim Verification Mapping

Currently, `SessionProof` records stage-level signed claims for implemented leaves. In the proposed CCIP integration, each stage would map CCIP lifecycle events into the existing SATP proof pipeline:

| SATP Stage         | Evidence Captured                                                    | Source / Contract Event                                      |
| ------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------ |
| Stage 1            | Session agreement, initial nonces, participant identities            | Gateway JWS signatures                                       |
| Stage 2            | Source lock transaction receipt (`status`, `blockNumber`, `gasUsed`) | `TokenPool.Locked` / `EVMLeaf.getReceipt`                    |
| Stage 2 (Proposed) | CCIP Message Identifier (`bytes32 messageId`), lane selector         | `Router.CCIPSendRequested`                                   |
| Stage 3 (Proposed) | CCIP commit attestation, destination execution receipt               | `CommitStore.ReportAccepted`, `Router.ExecutionStateChanged` |
| Stage 3            | Beneficiary mint confirmation and final session hash                 | Destination receipt & gateway session ledger                 |

---

## Gateway Configurations (Current CLI Schema)

The SATP Hermes CLI validates gateway JSON files against the schema in `src/examples/config/satp-gateway1-config.json` and `src/examples/config/satp-gateway2-config.json` (requiring `gid`, `counterPartyGateways`, `ccConfig`, `keyPair`, and `ontologyPath`).

### Gateway 1 (Source Gateway - EVM Chain A)

`config/satp-gateway1-config.json` (based on `src/examples/config/satp-gateway1-config.json`):

```json
{
  "gid": {
    "id": "mockID-1",
    "name": "CustomGateway",
    "version": [
      {
        "Core": "v02",
        "Architecture": "v02",
        "Crash": "v02"
      }
    ],
    "connectedDLTs": [
      {
        "id": "EthereumLedgerTestNetwork1",
        "ledgerType": "ETHEREUM"
      }
    ],
    "proofID": "mockProofID10",
    "address": "http://satp-hermes-gateway-1",
    "gatewayClientPort": 3011,
    "gatewayServerPort": 3010,
    "gatewayOapiPort": 4010,
    "identificationCredential": {
      "signingAlgorithm": "SECP256K1",
      "pubKey": "036256069f81bcaae52a64965b8add79521ee54cb2ad3d85de5250d78cf0fc171c"
    }
  },
  "logLevel": "INFO",
  "counterPartyGateways": [
    {
      "id": "mockID-2",
      "name": "CustomGateway",
      "version": [
        {
          "Core": "v02",
          "Architecture": "v02",
          "Crash": "v02"
        }
      ],
      "connectedDLTs": [
        {
          "id": "EthereumLedgerTestNetwork2",
          "ledgerType": "ETHEREUM"
        }
      ],
      "proofID": "mockProofID11",
      "address": "http://satp-hermes-gateway-2",
      "gatewayClientPort": 3111,
      "gatewayServerPort": 3110,
      "gatewayOapiPort": 4110,
      "identificationCredential": {
        "signingAlgorithm": "SECP256K1",
        "pubKey": "024c0cf54f92d23dbb3d409a8047aa2a44abcb911767d3516b19fd94c2358dec65"
      }
    }
  ],
  "environment": "development",
  "ccConfig": {
    "bridgeConfig": [
      {
        "networkIdentification": {
          "id": "EthereumLedgerTestNetwork1",
          "ledgerType": "ETHEREUM"
        },
        "signingCredential": {
          "transactionSignerEthAccount": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "secret": "<DEPLOY_TIME_PRIVATE_KEY_HEX>",
          "type": "PRIVATE_KEY_HEX"
        },
        "gasConfig": {
          "gas": "6721975",
          "gasPrice": "20000000000"
        },
        "connectorOptions": {
          "rpcApiHttpHost": "http://host.docker.internal:8545"
        },
        "claimFormats": [1]
      }
    ]
  },
  "keyPair": {
    "privateKey": "<GW1_SECP256K1_PRIVATE_KEY_HEX>",
    "publicKey": "036256069f81bcaae52a64965b8add79521ee54cb2ad3d85de5250d78cf0fc171c"
  },
  "enableCrashRecovery": false,
  "ontologyPath": "/opt/cacti/satp-hermes/ontologies"
}
```

### Gateway 2 (Destination Gateway - EVM Chain B)

`config/satp-gateway2-config.json` (based on `src/examples/config/satp-gateway2-config.json`):

```json
{
  "gid": {
    "id": "mockID-2",
    "name": "CustomGateway",
    "version": [
      {
        "Core": "v02",
        "Architecture": "v02",
        "Crash": "v02"
      }
    ],
    "connectedDLTs": [
      {
        "id": "EthereumLedgerTestNetwork2",
        "ledgerType": "ETHEREUM"
      }
    ],
    "proofID": "mockProofID11",
    "address": "http://satp-hermes-gateway-2",
    "gatewayClientPort": 3111,
    "gatewayServerPort": 3110,
    "gatewayOapiPort": 4110,
    "identificationCredential": {
      "signingAlgorithm": "SECP256K1",
      "pubKey": "024c0cf54f92d23dbb3d409a8047aa2a44abcb911767d3516b19fd94c2358dec65"
    }
  },
  "logLevel": "INFO",
  "counterPartyGateways": [
    {
      "id": "mockID-1",
      "name": "CustomGateway",
      "version": [
        {
          "Core": "v02",
          "Architecture": "v02",
          "Crash": "v02"
        }
      ],
      "connectedDLTs": [
        {
          "id": "EthereumLedgerTestNetwork1",
          "ledgerType": "ETHEREUM"
        }
      ],
      "proofID": "mockProofID10",
      "address": "http://satp-hermes-gateway-1",
      "gatewayClientPort": 3011,
      "gatewayServerPort": 3010,
      "gatewayOapiPort": 4010,
      "identificationCredential": {
        "signingAlgorithm": "SECP256K1",
        "pubKey": "036256069f81bcaae52a64965b8add79521ee54cb2ad3d85de5250d78cf0fc171c"
      }
    }
  ],
  "environment": "development",
  "ccConfig": {
    "bridgeConfig": [
      {
        "networkIdentification": {
          "id": "EthereumLedgerTestNetwork2",
          "ledgerType": "ETHEREUM"
        },
        "signingCredential": {
          "transactionSignerEthAccount": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
          "secret": "<DEPLOY_TIME_PRIVATE_KEY_HEX>",
          "type": "PRIVATE_KEY_HEX"
        },
        "gasConfig": {
          "gas": "6721975",
          "gasPrice": "20000000000"
        },
        "connectorOptions": {
          "rpcApiHttpHost": "http://host.docker.internal:8546"
        },
        "claimFormats": [1]
      }
    ]
  },
  "keyPair": {
    "privateKey": "<GW2_SECP256K1_PRIVATE_KEY_HEX>",
    "publicKey": "024c0cf54f92d23dbb3d409a8047aa2a44abcb911767d3516b19fd94c2358dec65"
  },
  "enableCrashRecovery": false,
  "ontologyPath": "/opt/cacti/satp-hermes/ontologies"
}
```

> **Proposed CCIP Extension:** Once a CCIP leaf is added to `BridgeManager`, each gateway's `ccConfig.bridgeConfig` entry would include its CCIP router address, chain selector, token pool address, and fee token configuration rather than a top-level `satp.ccip` block.

---

## Walkthrough (Using Implemented Gateway Endpoints)

### 1. Prerequisites

- Node.js 20+
- Docker and Docker Compose v2
- Local EVM development nodes (e.g., ports `8545` and `8546`)

### 2. Two-Gateway Container Pattern

The repository includes a single-gateway template at `packages/cactus-plugin-satp-hermes/docker-compose-satp.yml`. For a two-gateway deployment, define two services in a Compose file (for example `docker-compose-two-gateways.yml` in your deployment directory) mounting `satp-gateway1-config.json` and `satp-gateway2-config.json`:

```yaml
services:
  satp-hermes-gateway-1:
    image: ghcr.io/hyperledger-cacti/cactus-plugin-satp-hermes:latest
    ports:
      - "4010:4010"
      - "3010:3010"
      - "3011:3011"
    volumes:
      - ./config/satp-gateway1-config.json:/opt/cacti/satp-hermes/config/config.json:ro
  satp-hermes-gateway-2:
    image: ghcr.io/hyperledger-cacti/cactus-plugin-satp-hermes:latest
    ports:
      - "4110:4110"
      - "3110:3110"
      - "3111:3111"
    volumes:
      - ./config/satp-gateway2-config.json:/opt/cacti/satp-hermes/config/config.json:ro
```

Start the containers:

```bash
docker compose -f docker-compose-two-gateways.yml up -d
```

Verify both gateways are healthy on their OpenAPI (`gatewayOapiPort`) listeners:

```bash
curl http://localhost:4010/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/healthcheck
curl http://localhost:4110/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/healthcheck
```

Expected output for each gateway:

```json
{ "status": "AVAILABLE" }
```

### 3. Initiate SATP Transfer (`POST /transact`)

Send a `TransactRequest` (matching `src/main/yml/bol/schemas.yml`) to Gateway 1's OpenAPI listener (`4010`):

```bash
curl -X POST http://localhost:4010/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/transact \
  -H "Content-Type: application/json" \
  -d '{
    "contextID": "MOCK_CONTEXT_ID",
    "sourceAsset": {
      "id": "asset-source-1",
      "owner": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      "contractName": "SATPToken",
      "contractAddress": "0xFf397bf29244Ffed3438FB0E0c74C326F7047B76",
      "networkId": {
        "id": "EthereumLedgerTestNetwork1",
        "ledgerType": "ETHEREUM"
      },
      "tokenType": "NONSTANDARD_FUNGIBLE",
      "referenceId": "ref-source-1",
      "ercTokenStandard": "ERC20",
      "amount": "1000000000000000000"
    },
    "receiverAsset": {
      "id": "asset-dest-1",
      "owner": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
      "contractName": "SATPToken",
      "contractAddress": "0x1234567890123456789012345678901234567890",
      "networkId": {
        "id": "EthereumLedgerTestNetwork2",
        "ledgerType": "ETHEREUM"
      },
      "tokenType": "NONSTANDARD_FUNGIBLE",
      "referenceId": "ref-dest-1",
      "ercTokenStandard": "ERC20",
      "amount": "1000000000000000000"
    }
  }'
```

Response (`TransactResponse`):

```json
{
  "sessionID": "691f24ad-3d74-4a32-b40e-0d848339fb2a-MOCK_CONTEXT_ID",
  "statusResponse": {
    "status": "ONGOING",
    "substatus": "UNKNOWN",
    "stage": "STAGE_1",
    "step": "NEW_SESSION_REQUEST",
    "startTime": "2026-11-18T18:00:00.000Z"
  }
}
```

> Note: `TransactRequest` does not currently accept a `destinationLane` object; lane routing over CCIP is part of the proposed bridge extension.

### 4. Audit Evidence and Proof Verification (`GET /proofs`)

Once the transfer completes, query persisted stage proofs using `/proofs?sessionIds=...` (note that `/audit?startTimestamp=...` is a separate endpoint that returns `auditEntries` across a time window):

```bash
curl "http://localhost:4010/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/proofs?sessionIds=691f24ad-3d74-4a32-b40e-0d848339fb2a-MOCK_CONTEXT_ID"
```

Response (`SessionProofsResponse`):

```json
{
  "proofs": [
    {
      "sessionId": "691f24ad-3d74-4a32-b40e-0d848339fb2a-MOCK_CONTEXT_ID",
      "stage": "STAGE_2",
      "step": "LOCK_ASSERTION",
      "claimType": "LOCK_ASSERTION_CLAIM",
      "signature": "<JWS_SIGNATURE>",
      "timestamp": "2026-11-18T18:00:15.340Z"
    }
  ]
}
```

---

## Recovery & Rollback Limitations

SATP Hermes crash recovery is driven by `RollbackStrategyFactory`, which selects compensation steps based on the SATP stage where a session stopped. Automatic `UNLOCK_ON_FAILURE` via a `CommitPreparationFailure` assertion is **not** implemented. Because a Chainlink CCIP cross-chain message dispatched through a router/token pool cannot be recalled once accepted on-chain, a dedicated CCIP lane adapter would need to handle lane-level failure states (such as manual token recovery or CCIP-specific compensation) before `RollbackStrategyFactory` can coordinate refunds.
