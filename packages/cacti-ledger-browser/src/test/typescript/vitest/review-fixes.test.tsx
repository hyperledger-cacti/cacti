/**
 * Fixes for the Copilot review of PR #4736: setup-guide URL hardening, crash
 * guard recovery, primary gateway resolution for instances configured via
 * "Manage gateways", and reachability after a failed refetch.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Plain (non-spy) health implementation: a vi.fn returning a rejected
// promise is reported by vitest's spy bookkeeping as an unhandled rejection.
const health = vi.hoisted(() => ({
  calls: [] as unknown[],
  impl: async (): Promise<string> => "AVAILABLE",
}));

vi.mock("../../../main/typescript/apps/satp/api", () => ({
  createSatpAdminApi: vi.fn((options: { gatewayUrl: string }) => ({
    gatewayUrl: options.gatewayUrl,
  })),
  fetchSessionIds: vi.fn().mockResolvedValue([]),
  fetchSessionStatus: vi.fn(),
  fetchAuditEntries: vi.fn().mockResolvedValue([]),
  fetchSupportedLedgers: vi.fn().mockResolvedValue([]),
  fetchGatewayHealth: (api: unknown) => {
    health.calls.push(api);
    return health.impl();
  },
  fetchSessionProofs: vi.fn().mockResolvedValue([]),
  fetchPromInstant: vi.fn(),
  fetchPromRange: vi.fn(),
}));

import SetupGuideLink from "../../../main/typescript/components/ui/SetupGuideLink";
import ErrorBoundary from "../../../main/typescript/components/ui/ErrorBoundary";
import {
  buildPersistedGatewayOptions,
  primaryInstanceGatewayUrl,
} from "../../../main/typescript/apps/satp/gateways";
import { useSatpAppStatus } from "../../../main/typescript/apps/satp/hooks";
import type { SatpGatewayEndpoint } from "../../../main/typescript/apps/satp/types";

describe("SetupGuideLink URL hardening", () => {
  it("renders nothing for non-http(s) or credentialed URLs", () => {
    for (const url of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "https://user:pass@example.com/guide",
      "not a url",
    ]) {
      const { container, unmount } = render(<SetupGuideLink url={url} />);
      expect(container, url).toBeEmptyDOMElement();
      unmount();
    }
  });

  it("opens http(s) guides without opener access or referrer", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    render(<SetupGuideLink url="https://example.com/guide" />);
    await userEvent.click(screen.getByRole("button", { name: /setup guide/i }));
    expect(open).toHaveBeenCalledWith(
      "https://example.com/guide",
      "_blank",
      "noopener,noreferrer",
    );
    open.mockRestore();
  });
});

describe("ErrorBoundary resetKey", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  function MaybeThrow({ fail }: { fail: boolean }) {
    if (fail) {
      throw new Error("page crashed");
    }
    return <span>healthy page</span>;
  }

  it("recovers when the reset key changes (navigating away from a crashed page)", () => {
    const { rerender } = render(
      <ErrorBoundary contextLabel="App" resetKey="/app/crashing">
        <MaybeThrow fail />
      </ErrorBoundary>,
    );
    expect(screen.getByText(/could not be rendered/)).toBeInTheDocument();

    // Same key: the error stays (no flicker back into a crash loop).
    rerender(
      <ErrorBoundary contextLabel="App" resetKey="/app/crashing">
        <MaybeThrow fail={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText(/could not be rendered/)).toBeInTheDocument();

    rerender(
      <ErrorBoundary contextLabel="App" resetKey="/app/other-page">
        <MaybeThrow fail={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText("healthy page")).toBeInTheDocument();
  });
});

describe("primary gateway of an instance", () => {
  it("uses gatewayUrl, else the first other gateway the instance names", () => {
    expect(primaryInstanceGatewayUrl({ gatewayUrl: "http://a.test" })).toBe(
      "http://a.test",
    );
    expect(
      primaryInstanceGatewayUrl({
        gatewayUrl: "",
        gateways: [{ url: "http://b.test/" }, { url: "http://c.test" }],
      }),
    ).toBe("http://b.test");
    expect(
      primaryInstanceGatewayUrl({
        gatewayUrl: "",
        counterpartyGatewayUrl: "http://cp.test",
      }),
    ).toBe("http://cp.test");
    expect(primaryInstanceGatewayUrl({ gatewayUrl: "" })).toBe("");
  });

  it("saving gateways of an empty instance promotes the active gateway to primary", () => {
    const gw = (url: string): SatpGatewayEndpoint => ({
      id: url,
      name: url,
      url,
      source: "user",
    });
    const saved = buildPersistedGatewayOptions(
      { gatewayUrl: "" },
      [gw("http://a.test"), gw("http://b.test"), gw("http://c.test")],
      "http://c.test",
      "http://b.test",
    );
    expect(saved.gatewayUrl).toBe("http://b.test");
    expect(saved.counterpartyGatewayUrl).toBe("http://c.test");
    expect(saved.gateways?.map((entry) => entry.url)).toEqual([
      "http://a.test",
    ]);
  });
});

describe("home card status", () => {
  function wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    );
  }

  beforeEach(() => {
    health.calls.length = 0;
    health.impl = async () => "AVAILABLE";
  });

  it("checks the first configured gateway when gatewayUrl is empty", async () => {
    const { result } = renderHook(
      () =>
        useSatpAppStatus({
          gatewayUrl: "",
          gateways: [{ name: "Saved", url: "http://saved.test:4010" }],
        }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.status.message).toBe(
      "SATP gateway is reachable at http://saved.test:4010",
    );
    expect(health.calls[0]).toEqual({
      gatewayUrl: "http://saved.test:4010",
    });
  });

  it("reports an outage even though an earlier check succeeded", async () => {
    let healthy = true;
    health.impl = async () => {
      if (healthy) {
        return "AVAILABLE";
      }
      throw new Error("gateway down");
    };
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { result } = renderHook(
      () => useSatpAppStatus({ gatewayUrl: "http://gw.test:4010" }),
      {
        wrapper: ({ children }) => (
          <QueryClientProvider client={client}>
            <MemoryRouter>{children}</MemoryRouter>
          </QueryClientProvider>
        ),
      },
    );
    await waitFor(() => expect(result.current.isInitialized).toBe(true));

    healthy = false;
    await client.refetchQueries();
    await waitFor(() =>
      expect(result.current.status.message).toBe(
        "SATP gateway is not reachable at http://gw.test:4010",
      ),
    );
    expect(result.current.isInitialized).toBe(false);
  });
});
