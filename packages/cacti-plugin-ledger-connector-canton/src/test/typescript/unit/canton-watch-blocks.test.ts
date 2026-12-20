import http from "http";

import express from "express";
import {
  BadRequestError,
  ForbiddenError,
  NotImplementedError,
  ServiceUnavailableError,
} from "http-errors-enhanced-cjs";
import { firstValueFrom, Observable, Subscription } from "rxjs";
import { Server as SocketIoServer } from "socket.io";
import { Servers } from "@hyperledger-cacti/cactus-common";

import { readCantonUpdates } from "../../../main/typescript/canton-wallet-sdk/update-reader";
import type { ICantonUpdateEntry } from "../../../main/typescript/canton-wallet-sdk";
import {
  CantonApiClient,
  WatchBlocksV1DisconnectedError,
  WatchBlocksV1Endpoint,
  WatchBlocksV1Error,
  WatchBlocksV1Progress,
} from "../../../main/typescript/public-api";
import type { PluginLedgerConnectorCanton } from "../../../main/typescript/plugin-ledger-connector-canton";
import {
  CantonSdkMock,
  CONNECTOR_SCOPES,
  createConnector,
  createSdkMock,
  startConnectorApi,
} from "../canton-test-utilities";

const PARTY = "Alice::1220";

function transactionEntry(offset: number): ICantonUpdateEntry {
  return {
    update: {
      Transaction: {
        value: {
          offset,
          updateId: `update-${offset}`,
          commandId: `command-${offset}`,
          effectiveAt: "2026-11-18T00:00:00Z",
          synchronizerId: "synchronizer-1",
          events: [
            {
              CreatedEvent: {
                contractId: `contract-${offset}`,
                templateId: "package:Asset:Asset",
                createArgument: { owner: PARTY },
                witnessParties: [PARTY],
                signatories: [PARTY],
                createdAt: "2026-11-18T00:00:00Z",
              },
            },
            {
              ArchivedEvent: {
                contractId: "contract-0",
                templateId: "package:Asset:Asset",
                witnessParties: [PARTY],
              },
            },
          ],
        },
      },
    },
  };
}

function progressAt(offset: number): WatchBlocksV1Progress {
  return {
    offset,
    updateId: `update-${offset}`,
    effectiveAt: "2026-11-18T00:00:00Z",
    synchronizerId: "synchronizer-1",
    events: [],
  };
}

function checkpointEntry(offset: number): ICantonUpdateEntry {
  return { update: { OffsetCheckpoint: { value: { offset } } } };
}

function setUp(
  options: {
    readonly allowedPartyIds?: readonly string[];
    readonly maxActiveContractLimit?: number;
    readonly watchBlocksPollIntervalMs?: number;
  } = {},
): { sdk: CantonSdkMock; connector: PluginLedgerConnectorCanton } {
  const sdk = createSdkMock();
  const connector = createConnector(
    { create: jest.fn().mockResolvedValue(sdk) },
    options,
  );
  return { sdk, connector };
}

describe("Canton connector: readUpdates", () => {
  test("starts at the ledger end when no offset is given", async () => {
    const { sdk, connector } = setUp();

    await expect(connector.readUpdates({ parties: [PARTY] })).resolves.toEqual({
      transactions: [],
      nextOffset: 10,
      limitReached: false,
    });
    expect(sdk.updates.read).not.toHaveBeenCalled();
  });

  test("waits at the ledger end when the offset equals it", async () => {
    const { sdk, connector } = setUp();

    await expect(
      connector.readUpdates({ parties: [PARTY], beginExclusive: 10 }),
    ).resolves.toEqual({
      transactions: [],
      nextOffset: 10,
      limitReached: false,
    });
    expect(sdk.updates.read).not.toHaveBeenCalled();
  });

  test("answers 501 when the injected SDK cannot read updates", async () => {
    const { ledger, party } = createSdkMock();
    const connector = createConnector({
      create: jest.fn().mockResolvedValue({ ledger, party }),
    });

    await expect(
      connector.readUpdates({ parties: [PARTY], beginExclusive: 3 }),
    ).rejects.toBeInstanceOf(NotImplementedError);
    expect(ledger.ledgerEnd).not.toHaveBeenCalled();
  });

  test("rejects an offset after the ledger end", async () => {
    const { sdk, connector } = setUp();

    await expect(
      connector.readUpdates({ parties: [PARTY], beginExclusive: 11 }),
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(sdk.updates.read).not.toHaveBeenCalled();
  });

  test("returns the transactions up to the ledger end and continues from it", async () => {
    const { sdk, connector } = setUp();
    jest
      .mocked(sdk.updates.read)
      .mockResolvedValue([transactionEntry(4), checkpointEntry(6)]);

    const page = await connector.readUpdates({
      parties: [PARTY],
      templateIds: ["#asset:Asset:Asset"],
      beginExclusive: 3,
    });

    expect(sdk.updates.read).toHaveBeenCalledWith({
      parties: [PARTY],
      templateIds: ["#asset:Asset:Asset"],
      interfaceIds: undefined,
      beginExclusive: 3,
      endInclusive: 10,
      limit: 200,
    });
    expect(page).toEqual({
      transactions: [
        {
          offset: 4,
          updateId: "update-4",
          commandId: "command-4",
          workflowId: undefined,
          effectiveAt: "2026-11-18T00:00:00Z",
          synchronizerId: "synchronizer-1",
          events: [
            {
              created: expect.objectContaining({
                contractId: "contract-4",
                synchronizerId: "synchronizer-1",
              }),
            },
            {
              archived: {
                contractId: "contract-0",
                templateId: "package:Asset:Asset",
                witnessParties: [PARTY],
              },
            },
          ],
        },
      ],
      nextOffset: 10,
      limitReached: false,
    });
  });

  test("continues after the last update of a full page", async () => {
    const { sdk, connector } = setUp({ maxActiveContractLimit: 2 });
    jest
      .mocked(sdk.updates.read)
      .mockResolvedValue([transactionEntry(4), checkpointEntry(5)]);

    const page = await connector.readUpdates({
      parties: [PARTY],
      beginExclusive: 3,
    });

    expect(page.nextOffset).toBe(5);
    expect(page.limitReached).toBe(true);
  });

  test("fails instead of repeating a full page that does not advance", async () => {
    const { sdk, connector } = setUp({ maxActiveContractLimit: 1 });
    jest.mocked(sdk.updates.read).mockResolvedValue([{ update: {} }]);

    await expect(
      connector.readUpdates({ parties: [PARTY], beginExclusive: 3 }),
    ).rejects.toThrow();
  });

  test("rejects a party the connector does not allow without contacting the ledger", async () => {
    const { sdk, connector } = setUp({ allowedPartyIds: [PARTY] });

    await expect(
      connector.readUpdates({ parties: ["Mallory::1220"], beginExclusive: 3 }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(sdk.ledger.ledgerEnd).not.toHaveBeenCalled();
  });

  test.each([
    ["a negative offset", { parties: [PARTY], beginExclusive: -1 }],
    ["no parties", { parties: [] }],
    [
      "both template and interface filters",
      { parties: [PARTY], templateIds: ["t"], interfaceIds: ["i"] },
    ],
  ])("rejects %s", async (_, request) => {
    const { connector } = setUp();

    await expect(connector.readUpdates(request)).rejects.toBeInstanceOf(
      BadRequestError,
    );
  });
});

describe("readCantonUpdates", () => {
  test.each([
    [
      "a template filter",
      { templateIds: ["#asset:Asset:Asset"] },
      [
        {
          identifierFilter: {
            TemplateFilter: {
              value: {
                templateId: "#asset:Asset:Asset",
                includeCreatedEventBlob: false,
              },
            },
          },
        },
      ],
    ],
    ["a party-wide filter", {}, []],
  ])(
    "requests a bounded ACS-delta section with %s",
    async (_, filter, cumulative) => {
      const ledgerProvider = { request: jest.fn().mockResolvedValue([]) };

      await readCantonUpdates(ledgerProvider, {
        parties: [PARTY],
        beginExclusive: 3,
        endInclusive: 10,
        limit: 50,
        ...filter,
      });

      expect(ledgerProvider.request).toHaveBeenCalledWith({
        method: "ledgerApi",
        params: {
          requestMethod: "post",
          resource: "/v2/updates",
          query: { limit: 50 },
          body: {
            beginExclusive: 3,
            endInclusive: 10,
            updateFormat: {
              includeTransactions: {
                eventFormat: {
                  filtersByParty: { [PARTY]: { cumulative } },
                  verbose: false,
                },
                transactionShape: "TRANSACTION_SHAPE_ACS_DELTA",
              },
            },
          },
        },
      });
    },
  );
});

describe("Canton connector: WatchBlocksV1", () => {
  const servers: http.Server[] = [];
  const socketServers: SocketIoServer[] = [];
  const subscriptions: Subscription[] = [];

  afterEach(async () => {
    jest.restoreAllMocks();
    for (const subscription of subscriptions.splice(0)) {
      subscription.unsubscribe();
    }
    for (const wsApi of socketServers.splice(0)) {
      wsApi.close();
    }
    for (const server of servers.splice(0)) {
      if (server.listening) {
        await Servers.shutdown(server);
      }
    }
  });

  async function startApi(
    connector: PluginLedgerConnectorCanton,
    scopes: readonly string[] = CONNECTOR_SCOPES,
  ): Promise<CantonApiClient> {
    const server = http.createServer();
    const app = express();
    server.on("request", app);
    const wsApi = new SocketIoServer();
    servers.push(server);
    socketServers.push(wsApi);
    return startConnectorApi(app, server, connector, { scopes, wsApi });
  }

  function firstError(
    stream: Observable<WatchBlocksV1Progress>,
  ): Promise<WatchBlocksV1Error> {
    return firstValueFrom(stream).then(
      () => {
        throw new Error("Expected the stream to fail.");
      },
      (error: WatchBlocksV1Error) => error,
    );
  }

  test("streams the transactions after lastSeenOffset", async () => {
    const { sdk, connector } = setUp();
    jest.mocked(sdk.updates.read).mockResolvedValue([transactionEntry(4)]);
    const apiClient = await startApi(connector);

    const progress = await firstValueFrom(
      apiClient.watchBlocksV1({ parties: [PARTY], lastSeenOffset: 3 }),
    );

    expect(progress).toMatchObject({ offset: 4, updateId: "update-4" });
    expect(sdk.updates.read).toHaveBeenCalledWith(
      expect.objectContaining({ beginExclusive: 3, endInclusive: 10 }),
    );
    await connector.shutdown();
  });

  test.each([
    [
      "a caller without the contract-read scope",
      CONNECTOR_SCOPES.filter((scope) => scope !== "read:canton-contracts"),
      { parties: [PARTY] },
      403,
    ],
    [
      "options with an unknown key",
      CONNECTOR_SCOPES,
      { parties: [PARTY], fromOffset: 3 },
      400,
    ],
    [
      "a party the connector does not allow",
      CONNECTOR_SCOPES,
      { parties: ["Mallory::1220"] },
      403,
    ],
  ])(
    "ends the stream with an error for %s",
    async (_, scopes, options, statusCode) => {
      const { sdk, connector } = setUp({ allowedPartyIds: [PARTY] });
      const apiClient = await startApi(connector, scopes);

      const error = await firstError(apiClient.watchBlocksV1(options as never));

      expect(error.statusCode).toBe(statusCode);
      expect(sdk.updates.read).not.toHaveBeenCalled();
      await connector.shutdown();
    },
  );

  test("ends active streams with HTTP 503 when the connector shuts down", async () => {
    const { connector } = setUp();
    const apiClient = await startApi(connector);
    const started = new Promise<void>((resolve) => {
      jest.spyOn(connector, "readUpdates").mockImplementationOnce(async () => {
        resolve();
        return { transactions: [], nextOffset: 10, limitReached: false };
      });
    });
    const error = firstError(apiClient.watchBlocksV1({ parties: [PARTY] }));
    await started;

    await connector.shutdown();

    await expect(error).resolves.toEqual(
      expect.objectContaining({
        statusCode: new ServiceUnavailableError().statusCode,
      }),
    );
  });

  test("stops polling when the client unsubscribes", async () => {
    const { connector } = setUp();
    const apiClient = await startApi(connector);
    const stopped = new Promise<void>((resolve) => {
      const stop = WatchBlocksV1Endpoint.prototype.stop;
      jest
        .spyOn(WatchBlocksV1Endpoint.prototype, "stop")
        .mockImplementation(function (this: WatchBlocksV1Endpoint, error) {
          stop.call(this, error);
          resolve();
        });
    });
    const started = new Promise<void>((resolve) => {
      jest.spyOn(connector, "readUpdates").mockImplementation(async () => {
        resolve();
        return { transactions: [], nextOffset: 10, limitReached: false };
      });
    });

    const subscription = apiClient
      .watchBlocksV1({ parties: [PARTY] })
      .subscribe();
    await started;
    subscription.unsubscribe();

    await expect(stopped).resolves.toBeUndefined();
    await connector.shutdown();
  });

  test("ends the stream with the resume offset when the socket disconnects", async () => {
    const { connector } = setUp();
    let reads = 0;
    const readUpdates = jest
      .spyOn(connector, "readUpdates")
      .mockImplementation(async () => {
        reads += 1;
        return reads === 1
          ? {
              transactions: [progressAt(7)],
              nextOffset: 7,
              limitReached: false,
            }
          : { transactions: [], nextOffset: 7, limitReached: false };
      });
    const apiClient = await startApi(connector);
    const [wsApi] = socketServers;
    const stream = apiClient.watchBlocksV1({ parties: [PARTY] });
    const ended = new Promise<unknown>((resolve) =>
      stream.subscribe({ error: resolve, complete: () => resolve(undefined) }),
    );
    await firstValueFrom(stream);

    // Drop the transport rather than disconnecting the socket: socket.io
    // would reconnect after this by default and resend the original options.
    for (const socket of wsApi.sockets.sockets.values()) {
      socket.conn.close();
    }

    const error = await ended;
    expect(error).toBeInstanceOf(WatchBlocksV1DisconnectedError);
    const { lastSeenOffset } = error as WatchBlocksV1DisconnectedError;
    expect(lastSeenOffset).toBe(7);

    // Subscribing again with that offset resumes after it.
    readUpdates.mockClear();
    const resumed = new Promise<unknown>((resolve) =>
      readUpdates.mockImplementation(async (request) => {
        resolve(request.beginExclusive);
        return { transactions: [], nextOffset: 7, limitReached: false };
      }),
    );
    const subscription = apiClient
      .watchBlocksV1({ parties: [PARTY], lastSeenOffset })
      .subscribe({ error: () => undefined });
    await expect(resumed).resolves.toBe(7);
    subscription.unsubscribe();
    await connector.shutdown();
  });

  test("keeps the starting offset for resuming when the socket drops before any transaction", async () => {
    const { connector } = setUp();
    const polling = new Promise<void>((resolve) => {
      jest.spyOn(connector, "readUpdates").mockImplementation(async () => {
        resolve();
        return { transactions: [], nextOffset: 5, limitReached: false };
      });
    });
    const apiClient = await startApi(connector);
    const [wsApi] = socketServers;
    const ended = new Promise<unknown>((resolve) =>
      apiClient
        .watchBlocksV1({ parties: [PARTY], lastSeenOffset: 5 })
        .subscribe({ error: resolve, complete: () => resolve(undefined) }),
    );
    await polling;

    for (const socket of wsApi.sockets.sockets.values()) {
      socket.conn.close();
    }

    const error = await ended;
    expect(error).toBeInstanceOf(WatchBlocksV1DisconnectedError);
    expect((error as WatchBlocksV1DisconnectedError).lastSeenOffset).toBe(5);
    await connector.shutdown();
  });

  test("does not replay an earlier transaction to a later subscriber", async () => {
    const { connector } = setUp({ watchBlocksPollIntervalMs: 10 });
    let releaseSecond = false;
    let reads = 0;
    jest.spyOn(connector, "readUpdates").mockImplementation(async () => {
      reads += 1;
      if (reads === 1) {
        return {
          transactions: [progressAt(1)],
          nextOffset: 1,
          limitReached: false,
        };
      }
      return releaseSecond
        ? { transactions: [progressAt(2)], nextOffset: 2, limitReached: false }
        : { transactions: [], nextOffset: 1, limitReached: false };
    });
    const apiClient = await startApi(connector);
    const stream = apiClient.watchBlocksV1({ parties: [PARTY] });
    const firstReceived = new Promise<void>((resolve) => {
      const subscription = stream.subscribe(() => resolve());
      subscriptions.push(subscription);
    });
    await firstReceived;

    const later = firstValueFrom(stream);
    releaseSecond = true;

    await expect(later).resolves.toEqual(progressAt(2));
    await connector.shutdown();
  });

  test("keeps the shared socket open until the last subscriber unsubscribes", async () => {
    const { connector } = setUp({ watchBlocksPollIntervalMs: 10 });
    let offset = 0;
    jest.spyOn(connector, "readUpdates").mockImplementation(async () => {
      offset += 1;
      return {
        transactions: [progressAt(offset)],
        nextOffset: offset,
        limitReached: false,
      };
    });
    const apiClient = await startApi(connector);
    const stream = apiClient.watchBlocksV1({ parties: [PARTY] });
    const received: number[] = [];
    let onReceived: () => void = () => undefined;
    const longLived = stream.subscribe((progress) => {
      received.push(progress.offset);
      onReceived();
    });

    const first = await firstValueFrom(stream);

    // The long-lived subscriber keeps receiving after firstValueFrom()
    // has unsubscribed.
    await new Promise<void>((resolve) => {
      onReceived = () => {
        if (received.some((offset) => offset >= first.offset + 3)) {
          resolve();
        }
      };
      onReceived();
    });
    expect(longLived.closed).toBe(false);

    const [wsApi] = socketServers;
    const [serverSocket] = wsApi.sockets.sockets.values();
    const socketClosed = new Promise<void>((resolve) =>
      serverSocket.once("disconnect", () => resolve()),
    );
    longLived.unsubscribe();
    await expect(socketClosed).resolves.toBeUndefined();
    await connector.shutdown();
  });

  test("does not start a poll timer when stopped while a read is pending", async () => {
    // Fake timers keep a regressed endpoint from holding a real 60 s timer.
    jest.useFakeTimers({
      doNotFake: ["nextTick", "setImmediate", "queueMicrotask"],
    });
    const setTimeoutSpy = jest.spyOn(global, "setTimeout");
    try {
      let finishRead: (page: unknown) => void = () => undefined;
      let readStarted: () => void = () => undefined;
      const started = new Promise<void>((resolve) => {
        readStarted = resolve;
      });
      const readUpdates = jest.fn(
        () =>
          new Promise((resolve) => {
            finishRead = resolve;
            readStarted();
          }),
      );
      const endpoint = new WatchBlocksV1Endpoint({
        socket: {
          id: "socket-1",
          emit: jest.fn(),
          decodedToken: { scope: [...CONNECTOR_SCOPES] },
        } as never,
        connector: { readUpdates } as never,
        pollIntervalMs: 60_000,
      });
      endpoint.start({ parties: [PARTY] });
      await started;

      endpoint.stop();
      finishRead({ transactions: [], nextOffset: 10, limitReached: false });
      await new Promise((resolve) => setImmediate(resolve));

      expect(readUpdates).toHaveBeenCalledTimes(1);
      const pollTimers = setTimeoutSpy.mock.calls.filter(
        (call: readonly unknown[]) => call[1] === 60_000,
      );
      expect(pollTimers).toHaveLength(0);
    } finally {
      jest.useRealTimers();
    }
  });
});
