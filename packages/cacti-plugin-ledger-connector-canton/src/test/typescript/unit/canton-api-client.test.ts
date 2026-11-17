import { randomUUID } from "crypto";
import { readFileSync } from "fs";
import http from "http";
import { AddressInfo } from "net";
import path from "path";

import { IListenOptions, Servers } from "@hyperledger-cacti/cactus-common";
import {
  installOpenapiValidationMiddleware,
  PluginRegistry,
} from "@hyperledger-cacti/cactus-core";
import express from "express";

import OAS from "../../../main/json/openapi.json";
import type { CantonCommand } from "../../../main/typescript/public-api";
import {
  CantonApiClient,
  CantonApiClientOptions,
  PluginLedgerConnectorCanton,
} from "../../../main/typescript/public-api";
import { ASSET_PACKAGE_ID, type CantonSdkMock } from "../canton-test-utilities";

const PACKAGE_ID = ASSET_PACKAGE_ID;
const DAR_BASE64 = readFileSync(
  path.join(__dirname, "../../daml/asset/cacti-canton-test-asset.dar"),
).toString("base64");

describe("Canton connector HTTP API", () => {
  const allScopes = [
    "write:canton-transactions",
    "read:canton-contracts",
    "read:canton-parties",
    "deploy:canton-packages",
  ];
  const activeContractEntry = {
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          contractId: "contract-1",
          templateId: "package:Module:Asset",
          createArgument: { owner: "Alice::1220" },
          witnessParties: ["Alice::1220"],
          signatories: ["Alice::1220"],
          createdAt: "2026-10-02T00:00:00Z",
        },
        synchronizerId: "synchronizer-1",
      },
    },
  };
  const sdk: CantonSdkMock = {
    ledger: {
      ledgerEnd: jest.fn(),
      internal: { submit: jest.fn() },
      acsReader: { raw: { read: jest.fn() } },
      dar: { upload: jest.fn() },
    },
    packages: { isVetted: jest.fn() },
    party: { list: jest.fn() },
    updates: { read: jest.fn() },
  };
  // The connector caches the SDK, so its mocks are re-armed before each test
  // instead of being replaced; one-shot overrides cannot leak between tests.
  beforeEach(() => {
    jest.mocked(sdk.ledger.ledgerEnd).mockReset().mockResolvedValue(10);
    jest.mocked(sdk.ledger.internal.submit).mockReset().mockResolvedValue({
      updateId: "update-1",
      completionOffset: 42,
    });
    jest
      .mocked(sdk.ledger.acsReader.raw.read)
      .mockReset()
      .mockResolvedValue([activeContractEntry]);
    jest.mocked(sdk.ledger.dar.upload).mockReset().mockResolvedValue();
    jest.mocked(sdk.packages.isVetted).mockReset().mockResolvedValue(true);
    jest.mocked(sdk.updates.read).mockReset().mockResolvedValue([]);
    jest
      .mocked(sdk.party.list)
      .mockReset()
      .mockResolvedValue(["Alice::1220", "Mallory::1220"]);
  });
  const createWalletSdk = jest.fn().mockResolvedValue(sdk);
  const connector = new PluginLedgerConnectorCanton({
    instanceId: randomUUID(),
    ledgerClientUrl: "http://127.0.0.1:7575",
    allowInsecureLoopbackHttp: true,
    auth: { method: "static", token: "test-only-token" },
    pluginRegistry: new PluginRegistry({ plugins: [] }),
    logLevel: "SILENT",
    walletSdkFactory: { create: createWalletSdk },
    allowedPartyIds: ["Alice::1220"],
    operationTimeoutMs: 1000,
  });
  const app = express();
  const server = http.createServer(app);
  let apiClient: CantonApiClient;

  beforeAll(async () => {
    app.use(express.json({ limit: "1mb" }));
    app.use((req, _res, next) => {
      const scopes = req.header("x-test-scopes")?.split(",") ?? [];
      (req as typeof req & { auth: { scope: string[] } }).auth = {
        scope: scopes,
      };
      next();
    });
    await installOpenapiValidationMiddleware({
      app,
      apiSpec: OAS,
      logLevel: "SILENT",
    });
    await connector.registerWebServices(app);

    const listenOptions: IListenOptions = {
      hostname: "127.0.0.1",
      port: 0,
      server,
    };
    const address = (await Servers.listen(listenOptions)) as AddressInfo;
    apiClient = new CantonApiClient(
      new CantonApiClientOptions({
        basePath: `http://${address.address}:${address.port}`,
        // The OpenAPI validator requires a bearer header; the test middleware
        // above stands in for token verification and supplies the scopes.
        accessToken: "test-only-token",
        baseOptions: {
          headers: { "x-test-scopes": allScopes.join(",") },
        },
      }),
    );
  });

  afterAll(async () => {
    await connector.shutdown();
    await Servers.shutdown(server);
  });

  test("creates and caches the five REST endpoints", async () => {
    const first = await connector.getOrCreateWebServices();
    const second = await connector.getOrCreateWebServices();

    expect(first).toHaveLength(5);
    expect(second).toBe(first);
    expect(first.map((endpoint) => endpoint.getPath()).sort()).toEqual(
      Object.keys(OAS.paths).sort(),
    );
  });

  test("documents the Canton rejection statuses returned by read endpoints", () => {
    const activeContractResponses =
      OAS.paths[
        "/api/v1/plugins/@hyperledger-cacti/cacti-plugin-ledger-connector-canton/get-active-contracts"
      ].post.responses;
    const partyResponses =
      OAS.paths[
        "/api/v1/plugins/@hyperledger-cacti/cacti-plugin-ledger-connector-canton/list-parties"
      ].get.responses;

    expect(Object.keys(activeContractResponses)).toEqual(
      expect.arrayContaining(["404", "409"]),
    );
    expect(Object.keys(partyResponses)).toEqual(
      expect.arrayContaining(["400", "404", "409"]),
    );
  });

  test("serves transaction, contract, party, and OpenAPI operations", async () => {
    const command = {
      CreateCommand: {
        templateId: "package:Module:Asset",
        createArguments: { owner: "Alice::1220" },
      },
    };

    const transaction = await apiClient.runTransactionV1({
      partyId: "Alice::1220",
      commandId: "command-1",
      commands: [command],
    });
    const contracts = await apiClient.getActiveContractsV1({
      parties: ["Alice::1220"],
    });
    const parties = await apiClient.listPartiesV1();
    const openApi = await apiClient.getOpenApiSpecV1();

    expect(transaction.data).toEqual({
      updateId: "update-1",
      completionOffset: 42,
    });
    expect(contracts.data).toMatchObject({
      contracts: [{ contractId: "contract-1" }],
      activeAtOffset: 10,
      limitReached: false,
    });
    expect(parties.data).toEqual({ parties: ["Alice::1220"] });
    expect(openApi.data).toMatchObject({
      info: { title: "Hyperledger Cacti Plugin - Connector Canton" },
    });
    expect(createWalletSdk).toHaveBeenCalledTimes(1);
  });

  test.each<{ name: string; command: CantonCommand }>([
    {
      name: "exercise",
      command: {
        ExerciseCommand: {
          templateId: "package:Module:Asset",
          contractId: "contract-1",
          choice: "Transfer",
          choiceArgument: { newOwner: "Bob::1220" },
        },
      },
    },
    {
      name: "create-and-exercise",
      command: {
        CreateAndExerciseCommand: {
          templateId: "package:Module:Asset",
          createArguments: { owner: "Alice::1220" },
          choice: "Transfer",
          choiceArgument: { newOwner: "Bob::1220" },
        },
      },
    },
  ])("accepts a $name command over HTTP", async ({ command }) => {
    await apiClient.runTransactionV1({
      partyId: "Alice::1220",
      commandId: "command-1",
      commands: [command],
    });

    expect(sdk.ledger.internal.submit).toHaveBeenLastCalledWith(
      expect.objectContaining({ commands: [command] }),
    );
  });

  test("deploys a DAR through the REST API", async () => {
    const { data } = await apiClient.deployDarV1({
      darBase64: DAR_BASE64,
      packageId: PACKAGE_ID,
    });

    expect(data).toEqual({ packageId: PACKAGE_ID });
  });

  test("answers 409 over REST when the package is not vetted after the upload", async () => {
    jest.mocked(sdk.packages.isVetted).mockResolvedValueOnce(false);

    await expect(
      apiClient.deployDarV1({ darBase64: DAR_BASE64, packageId: PACKAGE_ID }),
    ).rejects.toMatchObject({
      response: {
        status: 409,
        data: {
          message: expect.stringContaining(
            `Canton package ${PACKAGE_ID} is not vetted`,
          ),
        },
      },
    });
  });

  test.each([
    [
      "unknown fields",
      { darBase64: DAR_BASE64, packageId: PACKAGE_ID, darName: "x" },
    ],
    ["no packageId", { darBase64: DAR_BASE64 }],
    ["a malformed packageId", { darBase64: DAR_BASE64, packageId: "abc" }],
  ])(
    "rejects a DAR request with %s at the OpenAPI boundary",
    async (_, request) => {
      await expect(
        apiClient.deployDarV1(request as never),
      ).rejects.toMatchObject({ response: { status: 400 } });
      expect(sdk.ledger.dar.upload).not.toHaveBeenCalled();
    },
  );

  test("rejects an empty transaction at the OpenAPI boundary", async () => {
    await expect(
      apiClient.runTransactionV1({
        partyId: "Alice::1220",
        commandId: "command-1",
        commands: [],
      }),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });

  test("accepts null Daml values at the OpenAPI boundary", async () => {
    const command: CantonCommand = {
      CreateCommand: {
        templateId: "package:Module:Asset",
        createArguments: {
          owner: "Alice::1220",
          note: null,
          history: [null, { previousOwner: null }],
        },
      },
    };

    await apiClient.runTransactionV1({
      partyId: "Alice::1220",
      commandId: "command-with-nulls",
      commands: [command],
    });

    expect(sdk.ledger.internal.submit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        commandId: "command-with-nulls",
        commands: [command],
      }),
    );
  });

  test("rejects a transaction without a command ID at the OpenAPI boundary", async () => {
    const callsBefore = jest.mocked(sdk.ledger.internal.submit).mock.calls
      .length;

    await expect(
      apiClient.runTransactionV1({
        partyId: "Alice::1220",
        commands: [
          {
            CreateCommand: {
              templateId: "package:Module:Asset",
              createArguments: {},
            },
          },
        ],
      } as never),
    ).rejects.toMatchObject({ response: { status: 400 } });
    expect(sdk.ledger.internal.submit).toHaveBeenCalledTimes(callsBefore);
  });

  test("rejects a command that matches no command variant at the OpenAPI boundary", async () => {
    const callsBefore = jest.mocked(sdk.ledger.internal.submit).mock.calls
      .length;

    await expect(
      apiClient.runTransactionV1({
        partyId: "Alice::1220",
        commandId: "command-1",
        commands: [{}] as CantonCommand[],
      }),
    ).rejects.toMatchObject({ response: { status: 400 } });
    expect(sdk.ledger.internal.submit).toHaveBeenCalledTimes(callsBefore);
  });

  test("rejects a request without a bearer token at the OpenAPI boundary", async () => {
    await expect(
      apiClient.listPartiesV1({ headers: { Authorization: "" } }),
    ).rejects.toMatchObject({ response: { status: 401 } });
  });

  test("rejects combined template and interface filters", async () => {
    const callsBefore = jest.mocked(sdk.ledger.acsReader.raw.read).mock.calls
      .length;

    await expect(
      apiClient.getActiveContractsV1({
        parties: ["Alice::1220"],
        templateIds: ["package:Module:Asset"],
        interfaceIds: ["package:Module:AssetInterface"],
      }),
    ).rejects.toMatchObject({ response: { status: 400 } });
    expect(sdk.ledger.acsReader.raw.read).toHaveBeenCalledTimes(callsBefore);
  });

  test.each([
    {
      name: "transaction",
      call: () =>
        apiClient.runTransactionV1(
          {
            partyId: "Alice::1220",
            commandId: "command-1",
            commands: [
              {
                CreateCommand: {
                  templateId: "package:Module:Asset",
                  createArguments: {},
                },
              },
            ],
          },
          { headers: { "x-test-scopes": "read:canton-contracts" } },
        ),
    },
    {
      name: "active-contract query",
      call: () =>
        apiClient.getActiveContractsV1(
          { parties: ["Alice::1220"] },
          { headers: { "x-test-scopes": "read:canton-parties" } },
        ),
    },
    {
      name: "party query",
      call: () =>
        apiClient.listPartiesV1({
          headers: { "x-test-scopes": "read:canton-contracts" },
        }),
    },
    {
      name: "DAR deployment",
      call: () =>
        apiClient.deployDarV1(
          { darBase64: DAR_BASE64, packageId: PACKAGE_ID },
          { headers: { "x-test-scopes": "write:canton-transactions" } },
        ),
    },
  ])("rejects an insufficient scope for the $name", async ({ call }) => {
    await expect(call()).rejects.toMatchObject({ response: { status: 403 } });
  });

  test("serves the OpenAPI specification without scopes or a bearer token", async () => {
    const response = await apiClient.getOpenApiSpecV1({
      headers: { "x-test-scopes": "", Authorization: "" },
    });

    expect(response.status).toBe(200);
  });

  test.each([
    {
      name: "a party outside the allowlist (403)",
      call: () =>
        apiClient.runTransactionV1({
          partyId: "Mallory::1220",
          commandId: "command-1",
          commands: [
            {
              CreateCommand: {
                templateId: "package:Module:Asset",
                createArguments: {},
              },
            },
          ],
        }),
      arrange: () => undefined,
      status: 403,
      data: {
        message: "The requested Canton party is not allowed by this connector.",
      },
    },
    {
      name: "a duplicate command reported by Canton (409)",
      call: () =>
        apiClient.runTransactionV1({
          partyId: "Alice::1220",
          commandId: "command-1",
          commands: [
            {
              CreateCommand: {
                templateId: "package:Module:Asset",
                createArguments: {},
              },
            },
          ],
        }),
      arrange: () =>
        jest.mocked(sdk.ledger.internal.submit).mockRejectedValueOnce({
          code: "DUPLICATE_COMMAND",
          cause:
            "A command with the given command id has already been successfully processed for Alice::1220",
          context: { party: "Alice::1220", token: "must-not-leak" },
          errorCategory: 10,
          grpcCodeValue: 6,
        }),
      status: 409,
      data: { cantonErrorCode: "DUPLICATE_COMMAND" },
    },
    {
      name: "the participant list limit (413)",
      call: () => apiClient.getActiveContractsV1({ parties: ["Alice::1220"] }),
      arrange: () =>
        jest.mocked(sdk.ledger.acsReader.raw.read).mockRejectedValueOnce({
          code: "JSON_API_MAXIMUM_LIST_ELEMENTS_NUMBER_REACHED",
          cause: "Exceeded the configured limit",
          context: {},
          errorCategory: 8,
        }),
      status: 413,
      data: {
        cantonErrorCode: "JSON_API_MAXIMUM_LIST_ELEMENTS_NUMBER_REACHED",
      },
    },
    {
      name: "a missing contract-query resource (404)",
      call: () => apiClient.getActiveContractsV1({ parties: ["Alice::1220"] }),
      arrange: () =>
        jest.mocked(sdk.ledger.acsReader.raw.read).mockRejectedValueOnce({
          code: "CONTRACT_NOT_FOUND",
          cause: "must-not-leak",
          context: { contractId: "must-not-leak" },
          errorCategory: 11,
          grpcCodeValue: 5,
        }),
      status: 404,
      data: { cantonErrorCode: "CONTRACT_NOT_FOUND" },
    },
    {
      name: "an invalid party query reported by Canton (400)",
      call: () => apiClient.listPartiesV1(),
      arrange: () =>
        jest.mocked(sdk.party.list).mockRejectedValueOnce({
          code: "INVALID_PARTY_QUERY",
          cause: "must-not-leak",
          context: { party: "must-not-leak" },
          errorCategory: 8,
          grpcCodeValue: 3,
        }),
      status: 400,
      data: { cantonErrorCode: "INVALID_PARTY_QUERY" },
    },
    {
      name: "a conflicting party query reported by Canton (409)",
      call: () => apiClient.listPartiesV1(),
      arrange: () =>
        jest.mocked(sdk.party.list).mockRejectedValueOnce({
          code: "PARTY_QUERY_CONFLICT",
          cause: "must-not-leak",
          context: { party: "must-not-leak" },
          errorCategory: 10,
          grpcCodeValue: 9,
        }),
      status: 409,
      data: { cantonErrorCode: "PARTY_QUERY_CONFLICT" },
    },
    {
      name: "an upstream timeout (504)",
      call: () => apiClient.listPartiesV1(),
      arrange: () =>
        jest
          .mocked(sdk.party.list)
          .mockImplementationOnce(
            () => new Promise((resolve) => setTimeout(() => resolve([]), 1500)),
          ),
      status: 504,
      data: { message: "Canton party query exceeded 1000 ms" },
    },
  ])(
    "maps $name to its HTTP status without leaking ledger details",
    async ({ call, arrange, status, data }) => {
      arrange();

      const error = await call().then(
        () => undefined,
        (rejection: { response?: { status: number; data: unknown } }) =>
          rejection.response,
      );

      expect(error?.status).toBe(status);
      expect(error?.data).toMatchObject(data);
      expect(JSON.stringify(error?.data)).not.toContain("must-not-leak");
      expect(JSON.stringify(error?.data)).not.toContain("successfully");
    },
    10_000,
  );

  test("rejects a protected operation when the caller has no scopes", async () => {
    await expect(
      apiClient.listPartiesV1({ headers: { "x-test-scopes": "" } }),
    ).rejects.toMatchObject({ response: { status: 403 } });
  });

  test("does not expose a Wallet SDK exception in an HTTP response", async () => {
    const toJSON = jest.fn(() => ({
      headers: { Authorization: "Bearer must-not-leak" },
      token: "must-not-leak",
      clientSecret: "must-not-leak",
    }));
    jest
      .mocked(sdk.ledger.internal.submit)
      .mockRejectedValueOnce(
        Object.assign(new Error("must-not-leak"), { toJSON }),
      );

    await expect(
      apiClient.runTransactionV1({
        partyId: "Alice::1220",
        commandId: "command-1",
        commands: [
          {
            CreateCommand: {
              templateId: "package:Module:Asset",
              createArguments: {},
            },
          },
        ],
      }),
    ).rejects.toMatchObject({
      response: {
        status: 502,
        data: { message: "Canton ledger operation failed." },
      },
    });
    expect(toJSON).not.toHaveBeenCalled();
  });

  // Runs last: shutdown is terminal for the shared connector.
  test("answers 503 after the connector has been shut down", async () => {
    await connector.shutdown();

    await expect(apiClient.listPartiesV1()).rejects.toMatchObject({
      response: {
        status: 503,
        data: { message: "The Canton connector has been shut down." },
      },
    });
  });
});
