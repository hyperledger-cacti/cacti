/**
 * Fetches the `/status` of many sessions without hammering the gateway.
 *
 * The sessions list polls every few seconds and the gateway only offers a
 * per-session status endpoint, so a gateway with hundreds of past transfers
 * would get hundreds of simultaneous requests per poll. Two limits:
 *
 * - at most {@link STATUS_CONCURRENCY} requests are in flight per gateway;
 * - final statuses are remembered and not asked for again until
 *   {@link FINAL_STATUS_TTL_MS} passes.
 */
import type { SatpStatusInput } from "./transform";

/** Simultaneous `/status` requests per gateway and poll. */
export const STATUS_CONCURRENCY = 6;

/** How long a final status is trusted before it is fetched once more. */
export const FINAL_STATUS_TTL_MS = 5 * 60 * 1000;

/**
 * True when the gateway will not change this status any more. The gateway
 * maps its session states to `DONE` (completed) and `FAILED`/`REJECTED`;
 * any other failure (`FAILED`/`UNKNOWN_ERROR`) can still be recovered or
 * rolled back, so it is not final.
 */
export function isFinalStatus(status?: SatpStatusInput): boolean {
  return (
    status?.status === "DONE" ||
    (status?.status === "FAILED" && status.substatus === "REJECTED")
  );
}

/**
 * Runs `task` for every item with at most `limit` running at once. Results
 * keep the order of `items`; a failing task does not stop the others.
 */
export async function settleWithLimit<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results = new Array<PromiseSettledResult<R>>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = {
          status: "fulfilled",
          value: await task(items[index]),
        };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

interface RememberedStatus {
  status: SatpStatusInput;
  fetchedAtMs: number;
}

/** Final statuses by gateway URL, then session ID. */
const finalStatuses = new Map<string, Map<string, RememberedStatus>>();

/** Forgets every remembered status (tests). */
export function resetFinalStatusesForTests(): void {
  finalStatuses.clear();
}

/**
 * Statuses of `sessionIds` on one gateway, by session ID. Sessions whose
 * status request fails are left out (the list still shows their audit
 * data), unless a remembered final status is available.
 */
export async function fetchSessionStatuses(
  gatewayUrl: string,
  sessionIds: string[],
  fetchStatus: (sessionId: string) => Promise<SatpStatusInput>,
  nowMs: number = Date.now(),
): Promise<Record<string, SatpStatusInput>> {
  const remembered = finalStatuses.get(gatewayUrl);
  // Rebuilt on every poll, so sessions the gateway no longer lists go away.
  const keep = new Map<string, RememberedStatus>();
  const statuses: Record<string, SatpStatusInput> = {};

  const toFetch = sessionIds.filter((sessionId) => {
    const known = remembered?.get(sessionId);
    if (!known) {
      return true;
    }
    keep.set(sessionId, known);
    statuses[sessionId] = known.status;
    return nowMs - known.fetchedAtMs >= FINAL_STATUS_TTL_MS;
  });

  const results = await settleWithLimit(
    toFetch,
    STATUS_CONCURRENCY,
    fetchStatus,
  );
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      return;
    }
    const sessionId = toFetch[index];
    statuses[sessionId] = result.value;
    if (isFinalStatus(result.value)) {
      keep.set(sessionId, { status: result.value, fetchedAtMs: nowMs });
    } else {
      keep.delete(sessionId);
    }
  });

  finalStatuses.set(gatewayUrl, keep);
  return statuses;
}
