import type { ICantonLedgerApiRequest } from "./types";

/** Bounds the pages read for one package, whatever the participant returns. */
const MAX_VETTING_PAGES = 10;

/**
 * Vetting could be neither confirmed nor ruled out: the participant returned
 * more pages than the connector reads, a validity time it could not parse, or
 * vetting that only starts later. Retrying may succeed.
 */
export class VettingQueryIncompleteError extends Error {
  public constructor(reason: string) {
    super(`${reason}, so vetting could not be confirmed.`);
    this.name = "VettingQueryIncompleteError";
  }
}

interface ICantonLedgerRequester {
  request(args: ICantonLedgerApiRequest): Promise<unknown>;
}

interface IVettedPackage {
  readonly packageId?: string;
  /** RFC 3339 time from which the package is vetted; null = no bound. */
  readonly validFromInclusive?: string | null;
  /** RFC 3339 time until which the package is vetted; null = no bound. */
  readonly validUntilExclusive?: string | null;
}

type VettingValidity = "valid" | "expired" | "future";

/**
 * Where `now` falls in a package's vetting interval. The connector's clock
 * stands in for the ledger-effective time of the next transaction.
 */
function vettingValidityAt(pkg: IVettedPackage, now: number): VettingValidity {
  const bound = (value: string | null | undefined): number | undefined => {
    // The JSON Ledger API sends null for an unbounded side.
    if (value === undefined || value === null || value === "") {
      return undefined;
    }
    const time = Date.parse(value);
    if (Number.isNaN(time)) {
      throw new VettingQueryIncompleteError(
        "the participant returned an unreadable vetting validity time",
      );
    }
    return time;
  };
  const from = bound(pkg.validFromInclusive);
  const until = bound(pkg.validUntilExclusive);
  if (until !== undefined && now >= until) {
    return "expired";
  }
  return from !== undefined && now < from ? "future" : "valid";
}

interface IVettedPackagesPage {
  readonly vettedPackages?: ReadonlyArray<{
    readonly participantId?: string;
    readonly synchronizerId?: string;
    readonly packages?: ReadonlyArray<IVettedPackage>;
  }>;
  readonly nextPageToken?: string;
}

async function getParticipantId(
  ledger: ICantonLedgerRequester,
): Promise<string> {
  const response = (await ledger.request({
    method: "ledgerApi",
    params: {
      requestMethod: "get",
      resource: "/v2/parties/participant-id",
    },
  })) as { participantId?: unknown } | undefined;
  const participantId = response?.participantId;
  if (typeof participantId !== "string" || participantId.length === 0) {
    throw new Error(
      "The Canton participant did not return its participant ID.",
    );
  }
  return participantId;
}

/**
 * Whether this participant has vetted `packageId` now, on `synchronizerId`
 * when given and otherwise on any of its synchronizers. Vetting whose
 * validity interval has ended does not count, and vetting that starts later
 * raises VettingQueryIncompleteError. Vetting is what lets the
 * participant use a package in transactions; `GET /v2/packages` only shows
 * that a package was stored, even if an upload did not vet it. The check
 * uses the Ledger API's topology view (`POST /v2/package-vetting/list`).
 */
export async function isPackageVetted(
  ledger: ICantonLedgerRequester,
  packageId: string,
  synchronizerId?: string,
): Promise<boolean> {
  const participantId = await getParticipantId(ledger);
  const now = Date.now();
  let vettedLater = false;
  let pageToken = "";
  for (let page = 0; page < MAX_VETTING_PAGES; page++) {
    const response = (await ledger.request({
      method: "ledgerApi",
      params: {
        requestMethod: "post",
        resource: "/v2/package-vetting/list",
        body: {
          packageMetadataFilter: { packageIds: [packageId] },
          topologyStateFilter: {
            participantIds: [participantId],
            ...(synchronizerId === undefined
              ? {}
              : { synchronizerIds: [synchronizerId] }),
          },
          pageToken,
        },
      },
    })) as IVettedPackagesPage | undefined;
    for (const entry of response?.vettedPackages ?? []) {
      if (
        entry.participantId !== participantId ||
        (synchronizerId !== undefined &&
          entry.synchronizerId !== synchronizerId)
      ) {
        continue;
      }
      for (const pkg of entry.packages ?? []) {
        if (pkg.packageId !== packageId) {
          continue;
        }
        const validity = vettingValidityAt(pkg, now);
        if (validity === "valid") {
          return true;
        }
        vettedLater ||= validity === "future";
      }
    }
    pageToken = response?.nextPageToken ?? "";
    if (pageToken === "") {
      if (vettedLater) {
        // Vetted, but only from a later time: not usable yet, nor a conflict.
        throw new VettingQueryIncompleteError(
          "the package is vetted only from a later time",
        );
      }
      return false;
    }
  }
  // More pages remain, so the package may still be vetted: report the query
  // as incomplete rather than as a definite "not vetted".
  throw new VettingQueryIncompleteError(
    `the package vetting query returned more than ${MAX_VETTING_PAGES} pages`,
  );
}
