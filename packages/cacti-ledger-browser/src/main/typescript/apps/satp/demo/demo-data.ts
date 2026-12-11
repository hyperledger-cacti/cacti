/**
 * Bundled demo data of the SATP inspector's demo mode: two gateways of the
 * same transfers - the origin (SATP client side, snapshot role 1) and its
 * counterparty (server side, role 2) - each logging the messages of its own
 * side. Timestamps are relative to "now", so ages stay fresh.
 *
 * Sessions:
 *  - example-besu-fabric-completed  DONE on both sides, verified proofs
 *  - example-besu-fabric-ongoing    origin ahead, destination in stage 2
 *  - example-eth-polygon-failed     rejected in stage 2 with SATP error
 *                                   err_2.2.8 (asset already locked); its
 *                                   destination is a third gateway that is
 *                                   not part of the demo, so only the origin
 *                                   knows it
 *
 * Demo gateways use the reserved `.invalid` TLD (RFC 2606): the addresses
 * can never resolve, and the API client serves them from this module
 * without any network request.
 */
import type {
  SatpAuditEntry,
  SatpGatewayEndpoint,
  SatpSessionProof,
  SatpSessionStatusResponse,
} from "../types";

export type DemoSide = "origin" | "destination";

export const DEMO_GATEWAY_URLS: Record<DemoSide, string> = {
  origin: "https://demo-origin.satp.invalid",
  destination: "https://demo-destination.satp.invalid",
};

export const DEMO_GATEWAYS: SatpGatewayEndpoint[] = [
  {
    id: "demo-origin",
    name: "Demo origin gateway",
    url: DEMO_GATEWAY_URLS.origin,
    description: "Bundled demo data: the gateway that starts the transfers",
    source: "demo",
  },
  {
    id: "demo-destination",
    name: "Demo destination gateway",
    url: DEMO_GATEWAY_URLS.destination,
    description: "Bundled demo data: the counterparty gateway",
    source: "demo",
  },
];

/** Which demo gateway a URL addresses, if any. */
export function demoSideOf(url?: string): DemoSide | undefined {
  if (!url) {
    return undefined;
  }
  const normalized = url.trim().replace(/\/+$/, "").toLowerCase();
  return (Object.keys(DEMO_GATEWAY_URLS) as DemoSide[]).find(
    (side) => DEMO_GATEWAY_URLS[side] === normalized,
  );
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** proto `session.Type`: 1 = CLIENT (starts the transfer), 2 = SERVER. */
const ROLE: Record<DemoSide, number> = { origin: 1, destination: 2 };

interface DemoEvent {
  type: string;
  side: DemoSide | "both";
  state: number;
  offsetMs: number;
  claims?: Record<string, unknown>;
  extra?: Record<string, unknown>;
  proof?: { tag: string; description: string; messageType: string };
}

interface DemoSession {
  id: string;
  ageMs: number;
  onlyOn?: DemoSide;
  status: Partial<Record<DemoSide, [string, string, string]>>;
  snapshotBase: Record<string, unknown>;
  events: DemoEvent[];
}

const besuAsset = (owner: string, amount: string) => ({
  tokenId: "SATPToken",
  referenceId: "example-ref-1",
  tokenType: "TOKEN_TYPE_NONSTANDARD_FUNGIBLE",
  owner,
  amount,
  contractName: "SATPContract",
  contractAddress: "0x5fbdb2315678afecb367f032d93f642f64180aa3",
  networkId: { id: "BesuLedgerTestNetwork", type: "BESU_2X" },
});

const fabricAsset = (owner: string, amount: string) => ({
  tokenId: "SATPToken",
  referenceId: "example-ref-1",
  tokenType: "TOKEN_TYPE_NONSTANDARD_FUNGIBLE",
  owner,
  amount,
  contractName: "satp-contract",
  mspId: "Org2MSP",
  channelName: "mychannel",
  networkId: { id: "FabricLedgerTestNetwork", type: "FABRIC_2" },
});

const SESSIONS: DemoSession[] = [
  {
    id: "example-besu-fabric-completed",
    ageMs: 3 * HOUR,
    status: {
      origin: ["DONE", "COMPLETED", "STAGE_3"],
      destination: ["DONE", "COMPLETED", "STAGE_3"],
    },
    snapshotBase: {
      transferContextId: "ctx-besu-fabric-1",
      sourceBasePath: "Besu (localhost:8545)",
      recipientBasePath: "Fabric (mychannel)",
      senderGatewayNetworkId: "BesuLedgerTestNetwork",
      recipientGatewayNetworkId: "FabricLedgerTestNetwork",
      digitalAssetId: "SATPToken",
      senderAsset: besuAsset(
        "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "100",
      ),
      receiverAsset: fabricAsset("x509::/OU=client/CN=user1", "100"),
    },
    events: [
      {
        type: "TRANSFER_PROPOSAL",
        side: "origin",
        state: 1,
        offsetMs: -14 * MINUTE,
      },
      {
        type: "TRANSFER_PROPOSAL_RECEIPT",
        side: "destination",
        state: 1,
        offsetMs: -13.5 * MINUTE,
      },
      {
        type: "TRANSFER_COMMENCE",
        side: "origin",
        state: 1,
        offsetMs: -12 * MINUTE,
      },
      {
        type: "LOCK_ASSERT",
        side: "origin",
        state: 1,
        offsetMs: -9 * MINUTE,
        claims: {
          lockAssertionClaim: {
            receipt: "lock-receipt-example",
            signature: "0x10c41",
          },
        },
        proof: {
          tag: "lockAsset",
          description: "Client locks the asset on the source ledger",
          messageType: "LOCK_ASSERT",
        },
      },
      {
        type: "LOCK_ASSERT_RECEIPT",
        side: "destination",
        state: 1,
        offsetMs: -8.5 * MINUTE,
      },
      {
        type: "COMMIT_PREPARE",
        side: "origin",
        state: 1,
        offsetMs: -6 * MINUTE,
      },
      {
        type: "MINT_ASSERT",
        side: "destination",
        state: 1,
        offsetMs: -4 * MINUTE,
        claims: {
          mintAssertionClaim: {
            receipt: "mint-receipt-example",
            signature: "0x3171",
          },
        },
        proof: {
          tag: "mintAsset",
          description: "Server mints the asset on the destination ledger",
          messageType: "COMMIT_READY",
        },
      },
      {
        type: "BURN_ASSERT",
        side: "origin",
        state: 1,
        offsetMs: -3.5 * MINUTE,
        claims: {
          burnAssertionClaim: {
            receipt: "burn-receipt-example",
            signature: "0xb041",
          },
        },
        proof: {
          tag: "burnAsset",
          description: "Client burns the asset on the source ledger",
          messageType: "COMMIT_FINAL",
        },
      },
      {
        type: "TRANSFER_COMPLETE",
        side: "both",
        state: 2,
        offsetMs: -3 * MINUTE,
      },
    ],
  },
  {
    id: "example-besu-fabric-ongoing",
    ageMs: 90_000,
    status: {
      origin: ["PENDING", "WAIT_DESTINATION_TRANSACTION", "STAGE_3"],
      destination: ["PENDING", "WAIT_SOURCE_CONFIRMATIONS", "STAGE_2"],
    },
    snapshotBase: {
      transferContextId: "ctx-besu-fabric-2",
      sourceBasePath: "Besu (localhost:8545)",
      recipientBasePath: "Fabric (mychannel)",
      senderGatewayNetworkId: "BesuLedgerTestNetwork",
      recipientGatewayNetworkId: "FabricLedgerTestNetwork",
      digitalAssetId: "SATPToken",
      senderAsset: besuAsset(
        "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "25",
      ),
      receiverAsset: fabricAsset("x509::/OU=client/CN=user1", "25"),
    },
    events: [
      {
        type: "TRANSFER_PROPOSAL",
        side: "origin",
        state: 1,
        offsetMs: -6 * MINUTE,
      },
      {
        type: "TRANSFER_PROPOSAL_RECEIPT",
        side: "destination",
        state: 1,
        offsetMs: -5.5 * MINUTE,
      },
      {
        type: "TRANSFER_COMMENCE",
        side: "origin",
        state: 1,
        offsetMs: -5 * MINUTE,
      },
      {
        type: "LOCK_ASSERT",
        side: "origin",
        state: 1,
        offsetMs: -2 * MINUTE,
        claims: {
          lockAssertionClaim: {
            receipt: "lock-receipt-ongoing",
            signature: "0x10c42",
          },
        },
        proof: {
          tag: "lockAsset",
          description: "Client locks the asset on the source ledger",
          messageType: "LOCK_ASSERT",
        },
      },
      {
        type: "LOCK_ASSERT_RECEIPT",
        side: "destination",
        state: 1,
        offsetMs: -1.5 * MINUTE,
      },
      {
        type: "COMMIT_PREPARE",
        side: "origin",
        state: 1,
        offsetMs: -1 * MINUTE,
      },
    ],
  },
  {
    id: "example-eth-polygon-failed",
    ageMs: 26 * HOUR,
    onlyOn: "origin",
    status: { origin: ["FAILED", "REJECTED", "STAGE_2"] },
    snapshotBase: {
      transferContextId: "ctx-eth-polygon-1",
      sourceBasePath: "Ethereum (localhost:8546)",
      recipientBasePath: "Polygon (localhost:8547)",
      senderGatewayNetworkId: "EthereumLedgerTestNetwork",
      recipientGatewayNetworkId: "PolygonLedgerTestNetwork",
      digitalAssetId: "0x4411aa-example-erc721",
      senderAsset: {
        tokenId: "ExampleNFT#7",
        owner: "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        amount: "1",
        contractName: "ExampleNFT",
        networkId: { id: "EthereumLedgerTestNetwork", type: "ETHEREUM" },
      },
    },
    events: [
      {
        type: "TRANSFER_PROPOSAL",
        side: "origin",
        state: 1,
        offsetMs: -31 * MINUTE,
      },
      {
        type: "TRANSFER_COMMENCE",
        side: "origin",
        state: 1,
        offsetMs: -30 * MINUTE,
      },
      {
        type: "LOCK_ASSERT",
        side: "origin",
        state: 5,
        offsetMs: -28 * MINUTE,
        extra: {
          phaseError: "MESSAGE_TYPE_LOCK_ASSERT",
          errorCode:
            "err_2.2.8: asset already locked by session ctx-eth-polygon-0",
        },
      },
      {
        type: "TRANSFER_ROLLBACK_START",
        side: "origin",
        state: 5,
        offsetMs: -25 * MINUTE,
      },
      {
        type: "TRANSFER_ROLLBACK_COMPLETE",
        side: "origin",
        state: 5,
        offsetMs: -24 * MINUTE,
      },
    ],
  },
];

function sessionsOn(side: DemoSide): DemoSession[] {
  return SESSIONS.filter(
    (session) => !session.onlyOn || session.onlyOn === side,
  );
}

function eventsOn(session: DemoSession, side: DemoSide): DemoEvent[] {
  return session.events.filter(
    (event) => event.side === "both" || event.side === side,
  );
}

/** Deterministic hex stand-in for a message hash or signature. */
function hexOf(text: string, length = 40): string {
  let out = "";
  for (let i = 0; out.length < length; i++) {
    out += text
      .charCodeAt(i % text.length)
      .toString(16)
      .padStart(2, "0");
  }
  return `0x${out.slice(0, length)}`;
}

export function demoSessionIds(side: DemoSide): string[] {
  return sessionsOn(side).map((session) => session.id);
}

export function demoSupportedLedgers(side: DemoSide): string[] {
  return side === "origin" ? ["BESU", "ETHEREUM"] : ["FABRIC", "POLYGON"];
}

/** `/status` of a session, or `undefined` when this gateway does not know it. */
export function demoStatus(
  side: DemoSide,
  sessionId: string,
  now = Date.now(),
): SatpSessionStatusResponse | undefined {
  const session = sessionsOn(side).find(
    (candidate) => candidate.id === sessionId,
  );
  const status = session?.status[side];
  if (!session || !status) {
    return undefined;
  }
  const [state, substatus, stage] = status;
  return {
    status: state,
    substatus,
    stage,
    step: eventsOn(session, side).at(-1)?.type ?? "",
    startTime: new Date(now - session.ageMs - 32 * MINUTE).toISOString(),
  };
}

/** `/audit` entries of one gateway (claims and errors persist once set). */
export function demoAuditEntries(
  side: DemoSide,
  now = Date.now(),
): SatpAuditEntry[] {
  const entries: SatpAuditEntry[] = [];
  for (const session of sessionsOn(side)) {
    const endMs = now - session.ageMs;
    let carried: Record<string, unknown> = {};
    eventsOn(session, side).forEach((event, index) => {
      const timestamp = endMs + event.offsetMs;
      carried = { ...carried, ...(event.claims ?? {}), ...(event.extra ?? {}) };
      entries.push({
        auditEntryId: `${side}-${session.id}-${index + 1}`,
        timestamp,
        session: {
          sessionId: session.id,
          type: event.type,
          key: session.id,
          operation:
            event.side === "origin"
              ? "send"
              : event.side === "destination"
                ? "receive"
                : "done",
          sequenceNumber: index + 1,
          timestamp: String(timestamp),
          data: JSON.stringify({
            id: session.id,
            ...session.snapshotBase,
            ...carried,
            role: ROLE[side],
            state: event.state,
            lastSequenceNumber: index + 1,
            lastMessageHash: hexOf(`${side}:${session.id}:${index}`),
          }),
        },
      });
    });
  }
  return entries;
}

/** Signature-verified proofs (`/proofs`) of the given sessions. */
export function demoProofs(
  side: DemoSide,
  sessionIds: string[],
): SatpSessionProof[] {
  const proofs: SatpSessionProof[] = [];
  for (const session of sessionsOn(side)) {
    if (!sessionIds.includes(session.id)) {
      continue;
    }
    eventsOn(session, side).forEach((event, index) => {
      if (!event.proof) {
        return;
      }
      proofs.push({
        sessionId: session.id,
        step: {
          ...event.proof,
          role: event.side === "origin" ? "client" : "server",
          sequence: index + 1,
        },
        claim: JSON.stringify(event.claims ?? {}),
        signedClaim: hexOf(`sig:${side}:${session.id}:${event.proof.tag}`, 64),
      });
    });
  }
  return proofs;
}
