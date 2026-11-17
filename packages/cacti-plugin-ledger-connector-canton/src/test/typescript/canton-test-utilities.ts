import http from "http";
import { AddressInfo } from "net";
import axios from "axios";
import express from "express";
import type { Server as SocketIoServer } from "socket.io";
import { Servers } from "@hyperledger-cacti/cactus-common";
import { Constants } from "@hyperledger-cacti/cactus-core-api";
import { installOpenapiValidationMiddleware } from "@hyperledger-cacti/cactus-core";
import OAS from "../../main/json/openapi.json";
import TEST_ASSET_DAR_INFO from "../daml/asset/cacti-canton-test-asset.json";
import {
  CantonApiClient,
  CantonApiClientOptions,
} from "../../main/typescript/public-api";
import { PluginLedgerConnectorCanton } from "../../main/typescript/plugin-ledger-connector-canton";
import type {
  ICantonActiveContractEntry,
  ICantonWalletSdk,
  ICantonWalletSdkFactory,
} from "../../main/typescript/canton-wallet-sdk";
import { CantonWalletSdkFactory } from "../../main/typescript/canton-wallet-sdk";
import type { CantonCommand } from "../../main/typescript/generated/openapi/typescript-axios";

export const auth = {
  method: "self_signed" as const,
  issuer: "unsafe-auth",
  credentials: {
    clientId: "ledger-api-user",
    clientSecret: "test-only-secret",
    audience: "https://canton.network.global",
    scope: "",
  },
};

export const VALID_COMMAND: CantonCommand = {
  CreateCommand: {
    templateId: "package:Module:Asset",
    createArguments: {},
  },
};

export function toAcsEntry(contract: {
  readonly synchronizerId: string;
  readonly [field: string]: unknown;
}): ICantonActiveContractEntry {
  const { synchronizerId, ...createdEvent } = contract;
  return {
    contractEntry: {
      JsActiveContract: {
        createdEvent: createdEvent as never,
        synchronizerId,
      },
    },
  };
}

/**
 * Main package ID of the committed test DAR, written next to it by
 * `yarn build:test-dar` from `dpm damlc inspect-dar --json`.
 */
export const ASSET_PACKAGE_ID: string = TEST_ASSET_DAR_INFO.mainPackageId;

/** A Wallet SDK mock with the optional deployment and update members present. */
export type CantonSdkMock = ICantonWalletSdk & {
  readonly ledger: ICantonWalletSdk["ledger"] & {
    readonly dar: NonNullable<ICantonWalletSdk["ledger"]["dar"]>;
  };
  readonly packages: NonNullable<ICantonWalletSdk["packages"]>;
  readonly updates: NonNullable<ICantonWalletSdk["updates"]>;
};

export function createSdkMock(): CantonSdkMock {
  return {
    ledger: {
      ledgerEnd: jest.fn().mockResolvedValue(10),
      dar: {
        upload: jest.fn().mockResolvedValue(undefined),
      },
      internal: {
        submit: jest.fn().mockResolvedValue({
          updateId: "update-1",
          completionOffset: 42,
        }),
      },
      acsReader: {
        raw: {
          read: jest.fn().mockResolvedValue([]),
        },
      },
    },
    packages: {
      isVetted: jest.fn().mockResolvedValue(true),
    },
    party: {
      list: jest.fn().mockResolvedValue(["Alice::1220"]),
    },
    updates: {
      read: jest.fn().mockResolvedValue([]),
    },
  };
}

export function createConnector(
  walletSdkFactory: ICantonWalletSdkFactory,
  options: {
    readonly allowedPartyIds?: readonly string[];
    readonly operationTimeoutMs?: number;
    readonly maxInFlightOperations?: number;
    readonly maxActiveContractLimit?: number;
    readonly maxDarBytes?: number;
    readonly maxConcurrentDeployments?: number;
    readonly watchBlocksPollIntervalMs?: number;
  } = {},
): PluginLedgerConnectorCanton {
  return new PluginLedgerConnectorCanton({
    instanceId: "canton-connector-test",
    ledgerClientUrl: "http://127.0.0.1:7575",
    allowInsecureLoopbackHttp: true,
    auth,
    pluginRegistry: {} as never,
    walletSdkFactory,
    ...(options.allowedPartyIds === undefined ? { allowAllParties: true } : {}),
    ...options,
  });
}

export function createCommandWithSerializedSize(size: number): CantonCommand[] {
  const command = {
    CreateCommand: {
      templateId: "package:Module:Asset",
      createArguments: { payload: "" },
    },
  };
  const commands: CantonCommand[] = [command];
  const baseSize = Buffer.byteLength(JSON.stringify(commands), "utf8");
  command.CreateCommand.createArguments.payload = "x".repeat(size - baseSize);
  return commands;
}

export function createCommandWithPayloadNesting(levels: number): CantonCommand {
  let payload: unknown = "leaf";
  for (let index = 0; index < levels; index++) {
    payload = { value: payload };
  }
  return {
    CreateCommand: {
      templateId: "package:Module:Asset",
      createArguments: { payload },
    },
  } as CantonCommand;
}

export function createFactoryFixture() {
  const sdk = createSdkMock();
  const cactiLog = {
    debug: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    trace: jest.fn(),
    warn: jest.fn(),
  };
  const captured: {
    sdkLog?: (
      level: "info",
      context: Record<string, unknown>,
      message?: string,
    ) => void;
    clientOptions?: {
      baseUrl: URL;
      logger: Record<string, (...args: unknown[]) => unknown>;
      accessTokenProvider: unknown;
    };
    authLogger?: Record<string, (...args: unknown[]) => unknown>;
    ledgerClient?: Record<string, jest.Mock>;
    accessTokenProvider?: {
      getAuthContext: jest.Mock;
      getAccessToken: jest.Mock;
    };
    tokenProvider?: { getAuthContext: jest.Mock; getAccessToken: jest.Mock };
  } = {};
  const sdkCreate = jest.fn().mockResolvedValue(sdk);
  const moduleLoader = async () => ({
    SDK: { create: sdkCreate },
    CustomLogAdapter: class {
      public constructor(logFunction: typeof captured.sdkLog) {
        captured.sdkLog = logFunction;
      }
    },
    LedgerClient: class {
      public readonly getWithRetry = jest.fn();
      public readonly postWithRetry = jest.fn();
      public readonly patchWithRetry = jest.fn();
      public constructor(options: NonNullable<typeof captured.clientOptions>) {
        captured.clientOptions = options;
        captured.accessTokenProvider = options.accessTokenProvider as never;
        captured.ledgerClient = this as never;
      }
    },
    AuthTokenProvider: class {
      public readonly getAccessToken = jest.fn().mockResolvedValue("token");
      public readonly getAuthContext = jest
        .fn()
        .mockResolvedValue({ userId: "ledger-api-user" });
      public constructor(_config: unknown, logger: typeof captured.authLogger) {
        captured.authLogger = logger;
        captured.tokenProvider = this as never;
      }
    },
  });
  const factory = new CantonWalletSdkFactory(
    cactiLog as never,
    moduleLoader as never,
  );
  return { cactiLog, captured, factory, sdk, sdkCreate };
}

export const PING_TEMPLATE_ID =
  "#canton-builtin-admin-workflow-ping:Canton.Internal.Ping:Ping";

export const RESOLVED_PING_TEMPLATE_ID =
  /^[0-9a-f]{64}:Canton\.Internal\.Ping:Ping$/;

export function ledgerApiUserOf(token: string): string {
  const [, payload] = token.split(".");
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
  if (typeof claims.sub !== "string" || claims.sub.length === 0) {
    throw new Error("The LocalNet token has no sub claim");
  }
  return claims.sub;
}

interface IUserRightsResponse {
  readonly rights?: Array<{
    readonly kind?: {
      readonly CanActAs?: {
        readonly value?: { readonly party?: string };
      };
    };
  }>;
}

/** Returns a party the LocalNet token's Ledger API user can act as. */
export async function getLocalNetActAsParty(
  jsonLedgerApiHost: string,
  token: string,
): Promise<string> {
  const userId = ledgerApiUserOf(token);
  const { data } = await axios.get<IUserRightsResponse>(
    `${jsonLedgerApiHost}/v2/users/${encodeURIComponent(userId)}/rights`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const party = data.rights
    ?.map((right) => right.kind?.CanActAs?.value?.party)
    .find((candidate): candidate is string => typeof candidate === "string");
  if (!party) {
    throw new Error("The LocalNet user has no CanActAs party");
  }
  return party;
}

export function createPingCommand(pingId: string, partyId: string) {
  return {
    CreateCommand: {
      templateId: PING_TEMPLATE_ID,
      createArguments: {
        id: pingId,
        initiator: partyId,
        responder: partyId,
      },
    },
  };
}

export function invalidateJwt(token: string): string {
  const segments = token.split(".");
  const signature = segments[2];
  if (segments.length !== 3 || !signature) {
    throw new Error("The LocalNet token is not a signed JWT");
  }
  const replacement = signature[0] === "A" ? "B" : "A";
  segments[2] = `${replacement}${signature.slice(1)}`;
  return segments.join(".");
}

export const CONNECTOR_SCOPES: readonly string[] = [
  "write:canton-transactions",
  "read:canton-contracts",
  "read:canton-parties",
  "deploy:canton-packages",
];

export async function startConnectorApi(
  app: express.Express,
  server: http.Server,
  connector: PluginLedgerConnectorCanton,
  options: {
    readonly scopes?: readonly string[];
    readonly jsonBodyLimit?: string;
    /** Also serves WatchBlocksV1; the caller closes it. */
    readonly wsApi?: SocketIoServer;
  } = {},
): Promise<CantonApiClient> {
  // Stand-in for the API server's JWT verification: it grants the given
  // connector scopes to the test request. Ledger authentication is still
  // performed by the real LocalNet participant using the connector's token.
  app.use(express.json({ limit: options.jsonBodyLimit ?? "1mb" }));
  app.use((req, _res, next) => {
    (req as typeof req & { auth: { scope: string[] } }).auth = {
      scope: [...(options.scopes ?? CONNECTOR_SCOPES)],
    };
    next();
  });
  await installOpenapiValidationMiddleware({
    app,
    apiSpec: OAS,
    logLevel: "INFO",
  });
  if (options.wsApi) {
    // Stand-in for the API server's socket.io JWT authorizer, which stores
    // the verified token as `decodedToken`.
    options.wsApi.attach(server, { path: Constants.SocketIoConnectionPathV1 });
    options.wsApi.use((socket, next) => {
      Object.assign(socket, {
        decodedToken: { scope: [...(options.scopes ?? CONNECTOR_SCOPES)] },
      });
      next();
    });
  }
  await connector.registerWebServices(app, options.wsApi);
  const address = (await Servers.listen({
    hostname: "127.0.0.1",
    port: 0,
    server,
  })) as AddressInfo;
  return new CantonApiClient(
    new CantonApiClientOptions({
      basePath: `http://${address.address}:${address.port}`,
      accessToken: "test-only-token",
    }),
  );
}
