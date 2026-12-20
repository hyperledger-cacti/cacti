import { readFileSync } from "fs";
import path from "path";

import {
  BadRequestError,
  ConflictError,
  GatewayTimeoutError,
  NotImplementedError,
  PayloadTooLargeError,
  ServiceUnavailableError,
} from "http-errors-enhanced-cjs";

import { VettingQueryIncompleteError } from "../../../main/typescript/canton-wallet-sdk/package-vetting";
import {
  MAX_CONCURRENT_DEPLOYMENTS,
  MAX_DAR_BYTES,
  MAX_IDENTIFIER_LENGTH,
} from "../../../main/typescript/public-api";
import {
  ASSET_PACKAGE_ID,
  createConnector,
  createSdkMock,
} from "../canton-test-utilities";

const PACKAGE_ID = ASSET_PACKAGE_ID;
const DAR = readFileSync(
  path.join(__dirname, "../../daml/asset/cacti-canton-test-asset.dar"),
);
const DAR_BASE64 = DAR.toString("base64");
// A daml-stdlib package bundled in the test DAR.
const DEPENDENCY_PACKAGE_ID =
  "3cde94fe9be5c700fc1d9a8ad2277e2c1214609f8c52a5b4db77e466875b8cb7";

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("Canton connector: DAR deployment", () => {
  function setUp(
    options: {
      readonly maxDarBytes?: number;
      readonly maxConcurrentDeployments?: number;
      readonly operationTimeoutMs?: number;
    } = {},
  ) {
    const sdk = createSdkMock();
    const connector = createConnector(
      { create: jest.fn().mockResolvedValue(sdk) },
      options,
    );
    return { sdk, connector };
  }

  test("uploads with vetting and returns the caller's package ID once it is vetted", async () => {
    const { sdk, connector } = setUp();

    const response = await connector.deployContract({
      darBase64: DAR_BASE64,
      packageId: PACKAGE_ID,
    });

    expect(response).toEqual({ packageId: PACKAGE_ID });
    expect(sdk.ledger.dar.upload).toHaveBeenCalledWith(
      DAR,
      PACKAGE_ID,
      undefined,
      true,
    );
    expect(sdk.packages.isVetted).toHaveBeenCalledWith(PACKAGE_ID, undefined);
  });

  test("checks vetting on the requested synchronizer", async () => {
    const { sdk, connector } = setUp();

    await connector.deployContract({
      darBase64: DAR_BASE64,
      packageId: PACKAGE_ID,
      synchronizerId: "synchronizer-1",
    });

    expect(sdk.ledger.dar.upload).toHaveBeenCalledWith(
      DAR,
      PACKAGE_ID,
      "synchronizer-1",
      true,
    );
    expect(sdk.packages.isVetted).toHaveBeenCalledWith(
      PACKAGE_ID,
      "synchronizer-1",
    );
  });

  test.each([
    ["blank", " "],
    ["oversized", "s".repeat(MAX_IDENTIFIER_LENGTH + 1)],
    ["not a string", 7],
  ])(
    "rejects a synchronizerId that is %s without contacting the ledger",
    async (_, synchronizerId) => {
      const { sdk, connector } = setUp();

      await expect(
        connector.deployContract({
          darBase64: DAR_BASE64,
          packageId: PACKAGE_ID,
          synchronizerId,
        } as never),
      ).rejects.toBeInstanceOf(BadRequestError);
      expect(sdk.ledger.dar.upload).not.toHaveBeenCalled();
    },
  );

  test("answers 501 when the injected SDK cannot deploy DARs", async () => {
    const { ledger, party } = createSdkMock();
    const connector = createConnector({
      create: jest.fn().mockResolvedValue({
        ledger: { ...ledger, dar: undefined },
        party,
      }),
    });

    await expect(
      connector.deployContract({
        darBase64: DAR_BASE64,
        packageId: PACKAGE_ID,
      }),
    ).rejects.toBeInstanceOf(NotImplementedError);
  });

  test("reports a conflict when the package is not vetted after the upload", async () => {
    const { sdk, connector } = setUp();
    jest.mocked(sdk.packages.isVetted).mockResolvedValue(false);

    await expect(
      connector.deployContract({
        darBase64: DAR_BASE64,
        packageId: PACKAGE_ID,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  test.each([
    ["missing", undefined],
    ["too short", "a".repeat(63)],
    ["uppercase", "A".repeat(64)],
    ["not hex", "z".repeat(64)],
  ])(
    "rejects a %s packageId without contacting the ledger",
    async (_, packageId) => {
      const { sdk, connector } = setUp();

      await expect(
        connector.deployContract({
          darBase64: DAR_BASE64,
          packageId,
        } as never),
      ).rejects.toBeInstanceOf(BadRequestError);
      expect(sdk.ledger.dar.upload).not.toHaveBeenCalled();
    },
  );

  test.each([
    ["a dependency bundled in the DAR", DEPENDENCY_PACKAGE_ID],
    ["an unrelated package", "0".repeat(64)],
  ])("rejects the ID of %s before uploading", async (_, packageId) => {
    const { sdk, connector } = setUp();

    await expect(
      connector.deployContract({ darBase64: DAR_BASE64, packageId }),
    ).rejects.toThrow(
      expect.objectContaining({
        status: 400,
        message: expect.stringContaining(
          "packageId is not the main package of the DAR",
        ),
      }),
    );
    expect(sdk.ledger.dar.upload).not.toHaveBeenCalled();
  });

  test("rejects an archive that is not a DAR without contacting the ledger", async () => {
    const { sdk, connector } = setUp();

    await expect(
      connector.deployContract({
        darBase64: Buffer.from("not a zip archive").toString("base64"),
        packageId: PACKAGE_ID,
      }),
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(sdk.ledger.dar.upload).not.toHaveBeenCalled();
  });

  test("rejects a DAR that is not base64 without contacting the ledger", async () => {
    const { sdk, connector } = setUp();

    await expect(
      connector.deployContract({
        darBase64: "not base64!",
        packageId: PACKAGE_ID,
      }),
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(sdk.ledger.dar.upload).not.toHaveBeenCalled();
  });

  test("rejects a DAR larger than maxDarBytes before decoding it", async () => {
    const { sdk, connector } = setUp({ maxDarBytes: DAR.length - 1 });

    await expect(
      connector.deployContract({
        darBase64: DAR_BASE64,
        packageId: PACKAGE_ID,
      }),
    ).rejects.toBeInstanceOf(PayloadTooLargeError);
    expect(sdk.ledger.dar.upload).not.toHaveBeenCalled();
  });

  test("rejects a deployment beyond maxConcurrentDeployments", async () => {
    const { sdk, connector } = setUp({ maxConcurrentDeployments: 2 });
    const upload = deferred();
    jest.mocked(sdk.ledger.dar.upload).mockReturnValue(upload.promise);
    const request = { darBase64: DAR_BASE64, packageId: PACKAGE_ID };

    const first = connector.deployContract(request);
    const second = connector.deployContract(request);
    await expect(connector.deployContract(request)).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );

    upload.resolve();
    await expect(first).resolves.toEqual({ packageId: PACKAGE_ID });
    await expect(second).resolves.toEqual({ packageId: PACKAGE_ID });
  });

  test("reserves the deployment slot before decoding the DAR", async () => {
    const { sdk, connector } = setUp({
      maxConcurrentDeployments: 1,
      maxDarBytes: DAR.length,
    });
    const upload = deferred();
    jest.mocked(sdk.ledger.dar.upload).mockReturnValue(upload.promise);

    const first = connector.deployContract({
      darBase64: DAR_BASE64,
      packageId: PACKAGE_ID,
    });
    // An oversized DAR is refused for capacity before it is ever measured
    // or decoded.
    await expect(
      connector.deployContract({
        darBase64: Buffer.alloc(DAR.length * 4).toString("base64"),
        packageId: PACKAGE_ID,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);

    upload.resolve();
    await first;
  });

  test("keeps the deployment slot until a timed-out upload settles", async () => {
    const { sdk, connector } = setUp({
      maxConcurrentDeployments: 1,
      operationTimeoutMs: 20,
    });
    const upload = deferred();
    jest.mocked(sdk.ledger.dar.upload).mockReturnValue(upload.promise);
    const request = { darBase64: DAR_BASE64, packageId: PACKAGE_ID };

    await expect(connector.deployContract(request)).rejects.toBeInstanceOf(
      GatewayTimeoutError,
    );
    // The SDK upload is still running and holding the DAR.
    await expect(connector.deployContract(request)).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );

    upload.resolve();
    await upload.promise;
    await new Promise((resolve) => setImmediate(resolve));
    await expect(connector.deployContract(request)).resolves.toEqual({
      packageId: PACKAGE_ID,
    });
  });

  test("answers 503 when the vetting query is incomplete", async () => {
    const { sdk, connector } = setUp();
    jest
      .mocked(sdk.packages.isVetted)
      .mockRejectedValue(
        new VettingQueryIncompleteError(
          "the package is vetted only from a later time",
        ),
      );

    await expect(
      connector.deployContract({
        darBase64: DAR_BASE64,
        packageId: PACKAGE_ID,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  test("releases the deployment slot when a deployment fails", async () => {
    const { sdk, connector } = setUp({ maxConcurrentDeployments: 1 });
    jest
      .mocked(sdk.ledger.dar.upload)
      .mockRejectedValueOnce(new Error("upload failed"));
    const request = { darBase64: DAR_BASE64, packageId: PACKAGE_ID };

    await expect(connector.deployContract(request)).rejects.toThrow();
    await expect(connector.deployContract(request)).resolves.toEqual({
      packageId: PACKAGE_ID,
    });
  });

  test("releases the deployment slot when validation fails", async () => {
    const { connector } = setUp({ maxConcurrentDeployments: 1 });

    await expect(
      connector.deployContract({
        darBase64: "not base64!",
        packageId: PACKAGE_ID,
      }),
    ).rejects.toBeInstanceOf(BadRequestError);
    await expect(
      connector.deployContract({
        darBase64: DAR_BASE64,
        packageId: PACKAGE_ID,
      }),
    ).resolves.toEqual({ packageId: PACKAGE_ID });
  });

  test.each([0, MAX_DAR_BYTES + 1, 1.5])(
    "rejects maxDarBytes = %p",
    (maxDarBytes) => {
      expect(() => setUp({ maxDarBytes })).toThrow("maxDarBytes");
    },
  );

  test.each([0, MAX_CONCURRENT_DEPLOYMENTS + 1, 1.5])(
    "rejects maxConcurrentDeployments = %p",
    (maxConcurrentDeployments) => {
      expect(() => setUp({ maxConcurrentDeployments })).toThrow(
        "maxConcurrentDeployments",
      );
    },
  );
});
