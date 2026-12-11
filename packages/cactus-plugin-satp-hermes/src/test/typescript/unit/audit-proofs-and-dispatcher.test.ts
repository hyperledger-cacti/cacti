import express from "express";
import type { AddressInfo } from "net";
import { JsObjectSigner } from "@hyperledger-cacti/cactus-common";
import { LedgerType } from "@hyperledger-cacti/cactus-core-api";
import { GatewayPersistence } from "../../../main/typescript/database/gateway-persistence";
import { KnexAuditEntryRepository } from "../../../main/typescript/database/repository/knex-audit-repository";
import type {
  IAuditEntryRepository,
  ILocalLogRepository,
} from "../../../main/typescript/database/repository/interfaces/repository";
import type {
  AuditEntry,
  GatewayChannel,
  SessionProof,
} from "../../../main/typescript/core/types";
import { create } from "@bufbuild/protobuf";
import {
  MessageStagesTimestampsSchema,
  Stage3TimestampsSchema,
  State,
} from "../../../main/typescript/generated/proto/cacti/satp/v13/session/session_pb";
import {
  Configuration,
  StatusResponseStatusEnum,
  StatusResponseSubstatusEnum,
  TransactionApi,
} from "../../../main/typescript/generated/gateway-client/typescript-axios";
import { MonitorService } from "../../../main/typescript/services/monitoring/monitor";
import { CancelEndpointV1 } from "../../../main/typescript/api1/transaction/cancel-endpoint";
import { GetRoutesEndpointV1 } from "../../../main/typescript/api1/transaction/routes-endpoint";
import { executeCancel } from "../../../main/typescript/api1/transaction/cancel-handler-service";
import { executeGetRoutes } from "../../../main/typescript/api1/transaction/get-routes-handler-service";
import type { BLODispatcher } from "../../../main/typescript/api1/dispatcher";
import type { SATPManager } from "../../../main/typescript/services/gateway/satp-manager";
import type { GatewayOrchestrator } from "../../../main/typescript/services/gateway/gateway-orchestrator";
import type { Request, Response } from "express";

describe("SATP-Hermes AuditEntry.proofs & Cancel/Routes handlers (#4761)", () => {
  it("avoids querying proofs on log writes and hydrates proofs on read via KnexAuditEntryRepository", async () => {
    const storedEntries: AuditEntry[] = [];
    const localRepository = {
      getCreated: () => true,
      create: jest.fn().mockResolvedValue(undefined),
    } as unknown as ILocalLogRepository;

    const auditRepository = {
      create: jest.fn(async (entry: AuditEntry) => {
        storedEntries.push(entry);
        return entry;
      }),
      readProofsBySessionIds: jest.fn(),
    } as unknown as IAuditEntryRepository;

    const persistence = new GatewayPersistence({
      localRepository,
      auditRepository,
      signer: new JsObjectSigner({ privateKey: new Uint8Array(32) }),
      pubKey: "pub-key",
      monitorService: MonitorService.createOrGetMonitorService({
        enabled: false,
      }),
    });

    await persistence.persistLogEntry({
      sessionId: "session-1",
      type: "LOCAL",
      operation: "LOCK",
      data: "payload-1",
      sequenceNumber: 1,
    });
    await persistence.storeProof({
      sessionId: "session-1",
      type: "PROOF",
      operation: "SIGN",
      data: "payload-2",
      sequenceNumber: 2,
    });

    expect(storedEntries).toHaveLength(2);
    expect(storedEntries[0].proofs).toEqual([]);
    expect(storedEntries[1].proofs).toEqual([]);
    expect(auditRepository.readProofsBySessionIds).not.toHaveBeenCalled();

    const realAuditRepo = new KnexAuditEntryRepository({
      client: "sqlite3",
      connection: { filename: ":memory:" },
      useNullAsDefault: true,
    });
    await realAuditRepo.migrate();
    try {
      const proof: SessionProof = {
        sessionId: "session-1",
        step: {
          tag: "newSessionRequest",
          description: "Transfer initiation claim",
          role: "client",
          sequence: 1,
        },
        claim: "claim-1",
        signedClaim: "sig-1",
      };
      await realAuditRepo.createProof(proof);
      await realAuditRepo.create({
        auditEntryId: "audit-1",
        session: {
          sessionId: "session-1",
          type: "LOCAL",
          key: "k-1",
          timestamp: "1",
          operation: "LOCK",
          data: "payload-1",
          sequenceNumber: 1,
        },
        timestamp: 1000,
        proofs: [],
      });

      const hydrated = await realAuditRepo.readById("audit-1");
      expect(hydrated.proofs).toEqual([proof]);
    } finally {
      await realAuditRepo.destroy();
    }
  });

  it("cancels an ongoing session, returns REJECTED status, and refuses already-terminal sessions", async () => {
    const clientData = {
      id: "session-cancel",
      state: State.ONGOING,
      senderGatewayNetworkId: { id: "net-a", ledgerType: LedgerType.Besu2X },
      recipientGatewayNetworkId: {
        id: "net-b",
        ledgerType: LedgerType.Fabric2,
      },
      senderGatewayOwnerId: "gw-a",
      receiverGatewayOwnerId: "gw-b",
      senderAsset: {
        amount: BigInt(10),
        tokenId: "TOK",
        networkId: { id: "net-a", type: LedgerType.Besu2X },
      },
      receiverAsset: {
        amount: BigInt(10),
        tokenId: "TOK",
        networkId: { id: "net-b", type: LedgerType.Fabric2 },
      },
      hashes: {},
    };
    const fakeSession = {
      getSessionState: jest.fn(() => clientData.state),
      hasClientSessionData: jest.fn(() => true),
      hasServerSessionData: jest.fn(() => false),
      getClientSessionData: jest.fn(() => clientData),
      getServerSessionData: jest.fn(),
    };
    const sessions = new Map([["session-cancel", fakeSession]]);
    const manager = {
      getSession: (id: string) => sessions.get(id),
      getSessions: () => sessions,
    } as unknown as SATPManager;

    const first = await executeCancel(
      "SILENT",
      { sessionID: "session-cancel" },
      manager,
    );
    expect(first.cancelSuccessful).toBe(true);
    expect(clientData.state).toBe(State.REJECTED);
    expect(first.statusResponse.status).toBe(StatusResponseStatusEnum.Failed);
    expect(first.statusResponse.substatus).toBe(
      StatusResponseSubstatusEnum.Rejected,
    );
    expect(first.statusResponse.originNetwork.id).toBe("net-a");

    const second = await executeCancel(
      "SILENT",
      { sessionID: "session-cancel" },
      manager,
    );
    expect(second.cancelSuccessful).toBe(false);
    expect(second.statusResponse.substatus).toBe(
      StatusResponseSubstatusEnum.Rejected,
    );

    await expect(
      executeCancel("SILENT", { sessionID: "missing-session" }, manager),
    ).rejects.toThrow(/not found/i);
    await expect(
      executeCancel("SILENT", { sessionID: "   " }, manager),
    ).rejects.toThrow(/sessionID is required/i);
  });

  it("returns matching local and counterparty routes while excluding self-routes", async () => {
    const manager = {
      getLoadedLedgers: () => [
        { id: "besu-1", ledgerType: LedgerType.Besu2X },
        { id: "fabric-1", ledgerType: LedgerType.Fabric2 },
      ],
    } as unknown as SATPManager;
    const channels = new Map<string, GatewayChannel>([
      [
        "gw-remote",
        {
          fromGatewayID: "gw-local",
          toGatewayID: "gw-remote",
          sessions: new Map(),
          connectedDLTs: [{ id: "eth-1", ledgerType: LedgerType.Ethereum }],
          clients: new Map(),
        },
      ],
    ]);
    const orchestrator = {
      ourGateway: { id: "gw-local" },
      getChannels: () => channels,
    } as unknown as GatewayOrchestrator;

    const allRoutes = await executeGetRoutes(
      "SILENT",
      undefined,
      manager,
      orchestrator,
    );
    expect(allRoutes.routes.map((r) => r.id)).toEqual([
      "gw-local:besu-1->fabric-1",
      "gw-remote:besu-1->eth-1",
      "gw-local:fabric-1->besu-1",
      "gw-remote:fabric-1->eth-1",
    ]);

    const filtered = await executeGetRoutes(
      "SILENT",
      {
        fromNetworkID: JSON.stringify({
          id: "besu-1",
          ledgerType: LedgerType.Besu2X,
        }),
        toDLTNetwork: { id: "eth-1", ledgerType: LedgerType.Ethereum },
        fromAmount: "100",
      },
      manager,
      orchestrator,
    );

    expect(filtered.routes).toHaveLength(1);
    expect(filtered.routes[0]).toMatchObject({
      id: "gw-remote:besu-1->eth-1",
      gatewayID: "gw-remote",
      fromDLTNetworkID: "besu-1",
      toDLTNetworkID: "eth-1",
      fromAmount: "100",
    });
  });

  it("wires CancelEndpointV1 and GetRoutesEndpointV1 to dispatcher and rejects missing sessionID", async () => {
    const cancelMock = jest.fn().mockResolvedValue({
      cancelSuccessful: true,
      statusResponse: { status: StatusResponseStatusEnum.Failed },
    });
    const getRoutesMock = jest.fn().mockResolvedValue({ routes: [] });
    const dispatcher = {
      Cancel: cancelMock,
      GetRoutes: getRoutesMock,
    } as unknown as BLODispatcher;

    const cancelEndpoint = new CancelEndpointV1({
      dispatcher,
      logLevel: "SILENT",
    });
    expect(cancelEndpoint.getVerbLowerCase()).toBe("post");
    expect(cancelEndpoint.getOperationId()).toBe("Cancel");

    const badRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as unknown as Response;
    await cancelEndpoint.handleRequest(
      { body: {} } as unknown as Request,
      badRes,
    );
    expect(badRes.status).toHaveBeenCalledWith(400);
    expect(cancelMock).not.toHaveBeenCalled();

    const okRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as unknown as Response;
    await cancelEndpoint.handleRequest(
      { body: { sessionID: "session-42" } } as unknown as Request,
      okRes,
    );
    expect(cancelMock).toHaveBeenCalledWith({ sessionID: "session-42" });
    expect(okRes.json).toHaveBeenCalledWith(
      expect.objectContaining({ cancelSuccessful: true }),
    );

    const routesEndpoint = new GetRoutesEndpointV1({
      dispatcher,
      logLevel: "SILENT",
    });
    expect(routesEndpoint.getVerbLowerCase()).toBe("get");
    expect(routesEndpoint.getOperationId()).toBe("GetRoutes");

    const routesRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as unknown as Response;
    await routesEndpoint.handleRequest(
      {
        query: {
          fromNetworkID: { id: "besu-1", ledgerType: LedgerType.Besu2X },
          toDLTNetwork: '{"id":"fabric-1"}',
          fromAmount: "50",
        },
      } as unknown as Request,
      routesRes,
    );
    expect(getRoutesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fromNetworkID: { id: "besu-1", ledgerType: LedgerType.Besu2X },
        toDLTNetwork: '{"id":"fabric-1"}',
        fromAmount: "50",
      }),
    );
    expect(routesRes.json).toHaveBeenCalledWith({ routes: [] });
  });

  it("rejects cancellation after COMMIT_FINAL without altering session state", async () => {
    const clientData = {
      id: "session-commit-final",
      state: State.ONGOING,
      receivedTimestamps: create(MessageStagesTimestampsSchema, {
        stage3: create(Stage3TimestampsSchema, {
          commitFinalAssertionRequestMessageTimestamp: "1700000000000",
        }),
      }),
    };
    const fakeSession = {
      getSessionState: () => clientData.state,
      hasClientSessionData: () => true,
      hasServerSessionData: () => false,
      getClientSessionData: () => clientData,
    };
    const manager = {
      getSession: jest.fn().mockReturnValue(fakeSession),
    } as unknown as SATPManager;

    const result = await executeCancel(
      "SILENT",
      { sessionID: "session-commit-final" },
      manager,
    );
    expect(result.cancelSuccessful).toBe(false);
    expect(clientData.state).toBe(State.ONGOING);
  });

  it("preserves distinct fromNetworkID and toDLTNetwork from TransactionApi.getRoutes client to GetRoutesEndpointV1", async () => {
    const getRoutesMock = jest.fn().mockResolvedValue({ routes: [] });
    const dispatcher = {
      GetRoutes: getRoutesMock,
    } as unknown as BLODispatcher;
    const routesEndpoint = new GetRoutesEndpointV1({
      dispatcher,
      logLevel: "SILENT",
    });

    const app = express();
    app.get(
      routesEndpoint.getPath(),
      routesEndpoint.getExpressRequestHandler(),
    );
    const server = await new Promise<ReturnType<typeof app.listen>>(
      (resolve) => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
      },
    );

    try {
      const { port } = server.address() as AddressInfo;
      const client = new TransactionApi(
        new Configuration({ basePath: `http://127.0.0.1:${port}` }),
      );
      await client.getRoutes(
        "besu-source-1",
        LedgerType.Besu2X,
        "100",
        "0xFromToken",
        "eth-dest-2",
        LedgerType.Ethereum,
        "0xToToken",
        "0xFromAddr",
        "0xToAddr",
      );

      expect(getRoutesMock).toHaveBeenCalledWith({
        fromNetworkID: { id: "besu-source-1", ledgerType: LedgerType.Besu2X },
        toDLTNetwork: { id: "eth-dest-2", ledgerType: LedgerType.Ethereum },
        fromAmount: "100",
        fromToken: "0xFromToken",
        toToken: "0xToToken",
        fromAddress: "0xFromAddr",
        toAddress: "0xToAddr",
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });
});
