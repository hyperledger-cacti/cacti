/**
 * SATP inspector demo mode: bundled demo data served in memory (no network),
 * a per-instance "Live data | Demo" switch, and real data only outside it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios from "axios";

import {
  DEMO_GATEWAYS,
  DEMO_GATEWAY_URLS,
  demoAuditEntries,
  demoProofs,
  demoSessionIds,
  demoSideOf,
  demoStatus,
} from "../../../main/typescript/apps/satp/demo/demo-data";
import {
  createSatpAdminApi,
  fetchAuditEntries,
  fetchSessionProofs,
  fetchSessionStatus,
} from "../../../main/typescript/apps/satp/api";
import { DemoSatpAdminApi } from "../../../main/typescript/apps/satp/demo/demo-api";
import {
  SatpGatewayProvider,
  useSatpGatewayContext,
} from "../../../main/typescript/apps/satp/context/GatewayContext";
import { gatewayStorageKeys } from "../../../main/typescript/apps/satp/gateways";
import { useSatpOptions } from "../../../main/typescript/apps/satp/hooks";
import satpAppDefinition from "../../../main/typescript/apps/satp";
import SessionsPage from "../../../main/typescript/apps/satp/pages/SessionsPage";
import type { GuiAppConfig } from "../../../main/typescript/common/supabase-types";

describe("demo data", () => {
  it("gives each side its own messages of the same sessions", () => {
    expect(demoSessionIds("origin")).toEqual([
      "example-besu-fabric-completed",
      "example-besu-fabric-ongoing",
      "example-eth-polygon-failed",
    ]);
    // The failed transfer's destination is not part of the demo.
    expect(demoSessionIds("destination")).toEqual([
      "example-besu-fabric-completed",
      "example-besu-fabric-ongoing",
    ]);

    const roles = (side: "origin" | "destination") => [
      ...new Set(
        demoAuditEntries(side).map(
          (entry) => JSON.parse(entry.session.data).role,
        ),
      ),
    ];
    expect(roles("origin")).toEqual([1]);
    expect(roles("destination")).toEqual([2]);
  });

  it("keeps timestamps relative to now", () => {
    const now = Date.UTC(2030, 0, 1);
    const entries = demoAuditEntries("origin", now);
    expect(Math.max(...entries.map((entry) => entry.timestamp))).toBeLessThan(
      now,
    );
    expect(
      Math.max(...entries.map((entry) => entry.timestamp)),
    ).toBeGreaterThan(now - 2 * 60 * 60 * 1000);
  });

  it("answers status and proofs per side, nothing for unknown sessions", () => {
    expect(demoStatus("origin", "example-eth-polygon-failed")?.substatus).toBe(
      "REJECTED",
    );
    expect(
      demoStatus("destination", "example-eth-polygon-failed"),
    ).toBeUndefined();
    expect(
      demoProofs("origin", ["example-besu-fabric-completed"]).map(
        (proof) => proof.step.tag,
      ),
    ).toEqual(["lockAsset", "burnAsset"]);
    expect(
      demoProofs("destination", ["example-besu-fabric-completed"]).map(
        (proof) => proof.step.tag,
      ),
    ).toEqual(["mintAsset"]);
  });

  it("recognizes only the reserved demo addresses", () => {
    expect(demoSideOf(DEMO_GATEWAY_URLS.origin)).toBe("origin");
    expect(demoSideOf(`${DEMO_GATEWAY_URLS.destination}/`)).toBe("destination");
    expect(demoSideOf("http://localhost:4010")).toBeUndefined();
    expect(
      demoSideOf("https://demo-origin.satp.invalid.evil.com"),
    ).toBeUndefined();
    for (const gateway of DEMO_GATEWAYS) {
      expect(new URL(gateway.url).hostname.endsWith(".invalid")).toBe(true);
    }
  });
});

describe("demo API (no network)", () => {
  const get = vi.spyOn(axios, "get");
  afterEach(() => get.mockClear());

  it("serves demo gateways in memory", async () => {
    const api = createSatpAdminApi({ gatewayUrl: DEMO_GATEWAY_URLS.origin });
    expect(api).toBeInstanceOf(DemoSatpAdminApi);
    expect((await fetchAuditEntries(api, 0)).length).toBeGreaterThan(0);
    expect(
      (await fetchSessionProofs(api, ["example-besu-fabric-completed"]))
        ?.length,
    ).toBe(2);
    expect(get).not.toHaveBeenCalled();
  });

  it("answers unknown sessions like a real gateway (404)", async () => {
    const api = createSatpAdminApi({
      gatewayUrl: DEMO_GATEWAY_URLS.destination,
    });
    await expect(
      fetchSessionStatus(api, "example-eth-polygon-failed"),
    ).rejects.toMatchObject({ response: { status: 404 } });
  });

  it("still uses HTTP for every other gateway", () => {
    expect(
      createSatpAdminApi({ gatewayUrl: "http://localhost:4010" }),
    ).not.toBeInstanceOf(DemoSatpAdminApi);
  });
});

describe("demo mode switch", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  const REAL = {
    gatewayUrl: "http://real-a.test:4010",
    counterpartyGatewayUrl: "http://real-b.test:4110",
  };

  function renderContext(appInstanceId = "inst-1") {
    return renderHook(
      () => ({ ctx: useSatpGatewayContext(), options: useSatpOptions() }),
      {
        wrapper: ({ children }) => (
          <MemoryRouter>
            <SatpGatewayProvider appInstanceId={appInstanceId} options={REAL}>
              {children}
            </SatpGatewayProvider>
          </MemoryRouter>
        ),
      },
    );
  }

  it("shows only demo gateways in demo mode and only real ones outside it", () => {
    const { result } = renderContext();
    expect(
      result.current.ctx.gateways.every((gw) => gw.source === "config"),
    ).toBe(true);

    act(() => result.current.ctx.setDemoMode(true));
    expect(result.current.ctx.gateways).toEqual(DEMO_GATEWAYS);
    expect(result.current.ctx.activeGatewayUrl).toBe(DEMO_GATEWAY_URLS.origin);
    expect(result.current.ctx.counterpartyGatewayUrl).toBe(
      DEMO_GATEWAY_URLS.destination,
    );
    expect(result.current.options.gatewayUrl).toBe(DEMO_GATEWAY_URLS.origin);
    expect(result.current.options.prometheusUrl).toBeUndefined();
    // Adding gateways is a live-data action.
    let added = true;
    act(() => {
      added = result.current.ctx.addGateway({
        name: "x",
        url: "http://x.test",
      });
    });
    expect(added).toBe(false);

    act(() => result.current.ctx.setDemoMode(false));
    expect(result.current.ctx.activeGatewayUrl).toBe(REAL.gatewayUrl);
    expect(result.current.ctx.counterpartyGatewayUrl).toBe(
      REAL.counterpartyGatewayUrl,
    );
  });

  it("does not touch the real selection and is remembered per instance", () => {
    const { result, unmount } = renderContext("inst-1");
    act(() =>
      result.current.ctx.setActiveGatewayUrl(REAL.counterpartyGatewayUrl),
    );
    act(() => result.current.ctx.setDemoMode(true));
    act(() =>
      result.current.ctx.setActiveGatewayUrl(DEMO_GATEWAY_URLS.destination),
    );
    expect(
      localStorage.getItem(gatewayStorageKeys("inst-1").activeGateway),
    ).toBe(REAL.counterpartyGatewayUrl);
    expect(localStorage.getItem(gatewayStorageKeys("inst-1").demoMode)).toBe(
      "on",
    );
    unmount();

    expect(renderContext("inst-1").result.current.ctx.demoMode).toBe(true);
    expect(renderContext("inst-2").result.current.ctx.demoMode).toBe(false);
  });
});

describe("demo mode end to end", () => {
  beforeEach(() => localStorage.clear());

  function makeApp(options: unknown): GuiAppConfig {
    return {
      id: "satp-demo-e2e",
      app_id: "satpInspector",
      instance_name: "Inspector",
      description: "",
      path: "/satp",
      options: options as Record<string, unknown>,
      created_at: "",
      updated_at: "",
    };
  }

  it("goes from onboarding to merged demo sessions without any network request", async () => {
    const get = vi.spyOn(axios, "get");
    const user = userEvent.setup();
    const instance = satpAppDefinition.createAppInstance(
      makeApp({ gatewayUrl: "" }),
    );
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter initialEntries={["/satp"]}>
          <Routes>
            <Route path="/satp" element={instance.routes[0].element}>
              <Route index element={<SessionsPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(
      await screen.findByRole("button", { name: "Try demo mode" }),
    );
    expect(
      await screen.findByText(/Demo mode: a bundled example/),
    ).toBeInTheDocument();

    const table = await screen.findByRole("table", { name: "satp sessions" });
    expect(
      await within(table).findByText("example-besu-fabric-completed"),
    ).toBeInTheDocument();
    const completed = within(table)
      .getByText("example-besu-fabric-completed")
      .closest("tr")!;
    expect(
      within(completed).getByText("Demo origin gateway"),
    ).toBeInTheDocument();
    expect(
      within(completed).getByText("Demo destination gateway"),
    ).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();

    // Back to live data: no gateway configured, so the onboarding returns.
    await user.click(screen.getByRole("button", { name: "Back to live data" }));
    expect(
      await screen.findByText("Add your first SATP gateway"),
    ).toBeInTheDocument();
    get.mockRestore();
  });
});
