import {
  isPackageVetted,
  VettingQueryIncompleteError,
} from "../../../main/typescript/canton-wallet-sdk/package-vetting";

const PACKAGE_ID = "a".repeat(64);
const PARTICIPANT_ID = "PAR::participant::1220";

interface IRecordedRequest {
  readonly method: string;
  readonly params?: {
    readonly requestMethod: string;
    readonly resource: string;
    readonly body?: unknown;
  };
}

function vettedOn(
  synchronizerId: string,
  packageIds: string[],
  participantId = PARTICIPANT_ID,
) {
  return {
    synchronizerId,
    participantId,
    topologySerial: 1,
    packages: packageIds.map((packageId) => ({ packageId })),
  };
}

function createLedger(pages: unknown[]) {
  const requests: IRecordedRequest[] = [];
  const remaining = [...pages];
  const request = jest.fn(async (args: IRecordedRequest) => {
    requests.push(args);
    if (args.params?.resource === "/v2/parties/participant-id") {
      return { participantId: PARTICIPANT_ID };
    }
    return remaining.shift() ?? { vettedPackages: [], nextPageToken: "" };
  });
  return { ledger: { request }, requests };
}

function vettingRequests(requests: IRecordedRequest[]) {
  return requests.filter(
    (r) => r.params?.resource === "/v2/package-vetting/list",
  );
}

describe("Canton connector: package vetting", () => {
  test("is true when this participant vetted the package on the synchronizer", async () => {
    const { ledger, requests } = createLedger([
      {
        vettedPackages: [vettedOn("sync::1", [PACKAGE_ID])],
        nextPageToken: "",
      },
    ]);

    await expect(isPackageVetted(ledger, PACKAGE_ID, "sync::1")).resolves.toBe(
      true,
    );
    expect(vettingRequests(requests)).toEqual([
      {
        method: "ledgerApi",
        params: {
          requestMethod: "post",
          resource: "/v2/package-vetting/list",
          body: {
            packageMetadataFilter: { packageIds: [PACKAGE_ID] },
            topologyStateFilter: {
              participantIds: [PARTICIPANT_ID],
              synchronizerIds: ["sync::1"],
            },
            pageToken: "",
          },
        },
      },
    ]);
  });

  test("is false when the package is vetted only on another synchronizer", async () => {
    const { ledger } = createLedger([
      {
        vettedPackages: [vettedOn("sync::2", [PACKAGE_ID])],
        nextPageToken: "",
      },
    ]);

    await expect(isPackageVetted(ledger, PACKAGE_ID, "sync::1")).resolves.toBe(
      false,
    );
  });

  test("is false when only another participant vetted the package", async () => {
    const { ledger } = createLedger([
      {
        vettedPackages: [vettedOn("sync::1", [PACKAGE_ID], "PAR::other::1")],
        nextPageToken: "",
      },
    ]);

    await expect(isPackageVetted(ledger, PACKAGE_ID, "sync::1")).resolves.toBe(
      false,
    );
  });

  test("is false when a different package is vetted", async () => {
    const { ledger } = createLedger([
      {
        vettedPackages: [vettedOn("sync::1", ["b".repeat(64)])],
        nextPageToken: "",
      },
    ]);

    await expect(isPackageVetted(ledger, PACKAGE_ID, "sync::1")).resolves.toBe(
      false,
    );
  });

  test("accepts any of this participant's synchronizers when none is requested", async () => {
    const { ledger, requests } = createLedger([
      {
        vettedPackages: [vettedOn("sync::9", [PACKAGE_ID])],
        nextPageToken: "",
      },
    ]);

    await expect(isPackageVetted(ledger, PACKAGE_ID)).resolves.toBe(true);
    const body = vettingRequests(requests)[0].params?.body as {
      topologyStateFilter: Record<string, unknown>;
    };
    expect(body.topologyStateFilter).toEqual({
      participantIds: [PARTICIPANT_ID],
    });
  });

  test("follows nextPageToken", async () => {
    const { ledger, requests } = createLedger([
      { vettedPackages: [], nextPageToken: "page-2" },
      {
        vettedPackages: [vettedOn("sync::1", [PACKAGE_ID])],
        nextPageToken: "",
      },
    ]);

    await expect(isPackageVetted(ledger, PACKAGE_ID, "sync::1")).resolves.toBe(
      true,
    );
    const pageTokens = vettingRequests(requests).map(
      (r) => (r.params?.body as { pageToken: string }).pageToken,
    );
    expect(pageTokens).toEqual(["", "page-2"]);
  });

  test("reports an incomplete query after a bounded number of pages", async () => {
    const { ledger, requests } = createLedger(
      Array.from({ length: 50 }, () => ({
        vettedPackages: [],
        nextPageToken: "more",
      })),
    );

    await expect(
      isPackageVetted(ledger, PACKAGE_ID, "sync::1"),
    ).rejects.toBeInstanceOf(VettingQueryIncompleteError);
    expect(vettingRequests(requests)).toHaveLength(10);
  });

  test("rejects a participant ID response without a participant ID", async () => {
    const request = jest.fn(async () => ({}));

    await expect(
      isPackageVetted({ request }, PACKAGE_ID, "sync::1"),
    ).rejects.toThrow("participant ID");
  });

  describe("vetting validity interval", () => {
    const NOW = "2026-12-09T12:00:00.000Z";
    const BEFORE = "2026-12-09T11:00:00.000Z";
    const AFTER = "2026-12-09T13:00:00.000Z";

    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(NOW) });
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    function vettedWith(validity: {
      validFromInclusive?: string | null;
      validUntilExclusive?: string | null;
    }) {
      return {
        vettedPackages: [
          {
            ...vettedOn("sync::1", []),
            packages: [{ packageId: PACKAGE_ID, ...validity }],
          },
        ],
        nextPageToken: "",
      };
    }

    test.each([
      ["unbounded", {}],
      [
        "unbounded as the Ledger API sends it",
        { validFromInclusive: null, validUntilExclusive: null },
      ],
      ["started earlier", { validFromInclusive: BEFORE }],
      ["starting exactly now", { validFromInclusive: NOW }],
      [
        "inside both bounds",
        { validFromInclusive: BEFORE, validUntilExclusive: AFTER },
      ],
    ])("is true for vetting that is %s", async (_, validity) => {
      const { ledger } = createLedger([vettedWith(validity)]);

      await expect(
        isPackageVetted(ledger, PACKAGE_ID, "sync::1"),
      ).resolves.toBe(true);
    });

    test.each([
      ["ended earlier", { validUntilExclusive: BEFORE }],
      ["ending exactly now", { validUntilExclusive: NOW }],
    ])("is false for vetting that %s", async (_, validity) => {
      const { ledger } = createLedger([vettedWith(validity)]);

      await expect(
        isPackageVetted(ledger, PACKAGE_ID, "sync::1"),
      ).resolves.toBe(false);
    });

    test.each([
      ["starts later", { validFromInclusive: AFTER }],
      ["has an unreadable time", { validUntilExclusive: "not a time" }],
    ])("reports an incomplete check when vetting %s", async (_, validity) => {
      const { ledger } = createLedger([vettedWith(validity)]);

      await expect(
        isPackageVetted(ledger, PACKAGE_ID, "sync::1"),
      ).rejects.toBeInstanceOf(VettingQueryIncompleteError);
    });

    test("is true when current vetting follows expired vetting", async () => {
      const { ledger } = createLedger([
        {
          vettedPackages: [
            {
              ...vettedOn("sync::1", []),
              packages: [
                { packageId: PACKAGE_ID, validUntilExclusive: BEFORE },
                { packageId: PACKAGE_ID, validFromInclusive: BEFORE },
              ],
            },
          ],
          nextPageToken: "",
        },
      ]);

      await expect(
        isPackageVetted(ledger, PACKAGE_ID, "sync::1"),
      ).resolves.toBe(true);
    });
  });
});
