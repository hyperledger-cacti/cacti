/**
 * Tests for how much traffic the inspector puts on a gateway: bounded and
 * remembered session status requests, one audit download shared by every
 * view derived from it, and cache keys that keep endpoints apart.
 */
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../main/typescript/apps/satp/api", () => ({
  createSatpAdminApi: vi.fn(() => ({})),
  fetchGatewayHealth: vi.fn(),
  fetchSupportedLedgers: vi.fn(),
  fetchSessionIds: vi.fn(),
  fetchSessionProofs: vi.fn(),
  fetchSessionStatus: vi.fn(),
  fetchAuditEntries: vi.fn(),
  fetchPromInstant: vi.fn(),
  fetchPromRange: vi.fn(),
}));

import { fetchAuditEntries } from "../../../main/typescript/apps/satp/api";
import { fallbackSatpGatewayUrl } from "../../../main/typescript/apps/satp/hooks";
import {
  satpAnalyticsQuery,
  satpMessageLogQuery,
  satpPromInstantQuery,
  satpPromRangeQuery,
} from "../../../main/typescript/apps/satp/queries";
import {
  FINAL_STATUS_TTL_MS,
  STATUS_CONCURRENCY,
  fetchSessionStatuses,
  isFinalStatus,
  resetFinalStatusesForTests,
  settleWithLimit,
} from "../../../main/typescript/apps/satp/session-statuses";

const GATEWAY = "http://gateway.test:4010";
const DONE = { status: "DONE", substatus: "COMPLETED" };
const PENDING = { status: "PENDING", substatus: "PARTIAL" };
const ids = (count: number) =>
  Array.from({ length: count }, (_, index) => `session-${index}`);

beforeEach(() => resetFinalStatusesForTests());

describe("settleWithLimit", () => {
  it("never runs more than the limit at once and keeps the order", async () => {
    let running = 0;
    let peak = 0;
    const results = await settleWithLimit(ids(40), 6, async (id) => {
      peak = Math.max(peak, ++running);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running--;
      return id;
    });
    expect(peak).toBe(6);
    expect(
      results.map((result) => result.status === "fulfilled" && result.value),
    ).toEqual(ids(40));
  });

  it("carries on when a task fails", async () => {
    const results = await settleWithLimit([1, 2, 3], 1, async (n) => {
      if (n === 2) {
        throw new Error("boom");
      }
      return n;
    });
    expect(results.map((result) => result.status)).toEqual([
      "fulfilled",
      "rejected",
      "fulfilled",
    ]);
  });
});

describe("isFinalStatus", () => {
  it("only trusts outcomes the gateway cannot change any more", () => {
    expect(isFinalStatus(DONE)).toBe(true);
    expect(isFinalStatus({ status: "FAILED", substatus: "REJECTED" })).toBe(
      true,
    );
    // Crash recovery or a rollback may still move these on.
    expect(
      isFinalStatus({ status: "FAILED", substatus: "UNKNOWN_ERROR" }),
    ).toBe(false);
    expect(isFinalStatus(PENDING)).toBe(false);
    expect(isFinalStatus(undefined)).toBe(false);
  });
});

describe("fetchSessionStatuses", () => {
  it("bounds simultaneous requests for a long session history", async () => {
    let running = 0;
    let peak = 0;
    const statuses = await fetchSessionStatuses(GATEWAY, ids(200), async () => {
      peak = Math.max(peak, ++running);
      await Promise.resolve();
      running--;
      return DONE;
    });
    expect(peak).toBeLessThanOrEqual(STATUS_CONCURRENCY);
    expect(Object.keys(statuses)).toHaveLength(200);
  });

  it("asks again only for sessions that can still change", async () => {
    const asked: string[] = [];
    const fetchStatus = async (id: string) => {
      asked.push(id);
      return id === "session-1" ? PENDING : DONE;
    };
    await fetchSessionStatuses(GATEWAY, ids(3), fetchStatus, 0);
    asked.length = 0;

    const second = await fetchSessionStatuses(GATEWAY, ids(3), fetchStatus, 1);
    expect(asked).toEqual(["session-1"]);
    expect(second["session-0"]).toEqual(DONE);

    asked.length = 0;
    await fetchSessionStatuses(
      GATEWAY,
      ids(3),
      fetchStatus,
      FINAL_STATUS_TTL_MS,
    );
    expect(asked).toEqual(ids(3));
  });

  it("keeps a remembered status when its re-check fails", async () => {
    await fetchSessionStatuses(GATEWAY, ids(1), async () => DONE, 0);
    const statuses = await fetchSessionStatuses(
      GATEWAY,
      ids(1),
      async () => {
        throw new Error("gateway down");
      },
      FINAL_STATUS_TTL_MS,
    );
    expect(statuses).toEqual({ "session-0": DONE });
  });

  it("does not mix up gateways that know the same session", async () => {
    await fetchSessionStatuses(GATEWAY, ids(1), async () => DONE, 0);
    const other = await fetchSessionStatuses(
      "http://other.test:4010",
      ids(1),
      async () => PENDING,
      1,
    );
    expect(other["session-0"]).toEqual(PENDING);
  });
});

describe("audit window", () => {
  function Views() {
    const analytics = useQuery(satpAnalyticsQuery({ gatewayUrl: GATEWAY }));
    const log = useQuery(satpMessageLogQuery({ gatewayUrl: GATEWAY }));
    return analytics.data && log.data ? (
      <p>
        {analytics.data.messageTypeStats.length} types, {log.data.length}{" "}
        messages
      </p>
    ) : null;
  }

  it("is downloaded once for all the views derived from it", async () => {
    vi.mocked(fetchAuditEntries).mockClear();
    vi.mocked(fetchAuditEntries).mockResolvedValue([
      {
        auditEntryId: "a-1",
        timestamp: 1,
        session: {
          sessionId: "a",
          type: "T",
          key: "a",
          operation: "T",
          sequenceNumber: 1,
          data: "{}",
        },
      },
    ]);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Views />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("1 types, 1 messages")).toBeInTheDocument();
    expect(fetchAuditEntries).toHaveBeenCalledTimes(1);
  });
});

describe("cache keys", () => {
  const at = (prometheusUrl: string) => ({
    gatewayUrl: GATEWAY,
    prometheusUrl,
  });

  it("keep metrics of different Prometheus servers apart", () => {
    const range = { startMs: 0, endMs: 1, stepSeconds: 1 };
    expect(satpPromInstantQuery(at("http://a"), "q").queryKey).not.toEqual(
      satpPromInstantQuery(at("http://b"), "q").queryKey,
    );
    expect(satpPromRangeQuery(at("http://a"), "q", range).queryKey).not.toEqual(
      satpPromRangeQuery(at("http://b"), "q", range).queryKey,
    );
  });

  it("use the normalized form of the operator's fallback gateway", () => {
    window.__LEDGER_BROWSER_CONFIG__ = { satpGatewayUrl: `${GATEWAY}/` };
    try {
      expect(fallbackSatpGatewayUrl()).toBe(GATEWAY);
    } finally {
      delete window.__LEDGER_BROWSER_CONFIG__;
    }
  });
});
