import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  queryOptions,
} from "@tanstack/react-query";

const loadConfig = vi.hoisted(() => vi.fn());

vi.mock("../../../main/typescript/common/queries", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../main/typescript/common/queries")
  >()),
  guiAppConfig: () =>
    queryOptions({ queryKey: ["test", "gui_app_config"], queryFn: loadConfig }),
}));

import Sidebar from "../../../main/typescript/components/Layout/Sidebar";
import { AppInstance } from "../../../main/typescript/common/types/app";

const mockAppConfig: AppInstance[] = [
  {
    id: "app-satp-1",
    appName: "SATP Inspector",
    instanceName: "My SATP Inspector",
    description: "SATP Gateway monitor",
    path: "/satp",
    options: {},
    menuEntries: [
      { title: "Sessions", url: "/" },
      { title: "Gateways", url: "/gateways" },
      { title: "Messages", url: "/messages" },
    ],
    routes: [],
    useAppStatus: () => ({
      isPending: false,
      isInitialized: true,
      status: { severity: "success", message: "OK" },
    }),
    StatusComponent: <div>Status</div>,
  },
];

function renderWithProviders(
  ui: React.ReactElement,
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
) {
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe("Sidebar Navigation", () => {
  it("renders brand header, overview link, config store and applications", () => {
    renderWithProviders(
      <MemoryRouter initialEntries={["/"]}>
        <Sidebar appConfig={mockAppConfig} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Cacti")).toBeInTheDocument();
    expect(screen.getByText("Ledger Browser")).toBeInTheDocument();
    expect(screen.getByText("App config store")).toBeInTheDocument();
    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.getByText("My SATP Inspector")).toBeInTheDocument();
    expect(screen.getByText("Create")).toBeInTheDocument();
    expect(screen.getByText("v3.0.1")).toBeInTheDocument();
  });

  it("renders sub-navigation entries when inside the active app route", () => {
    renderWithProviders(
      <MemoryRouter initialEntries={["/satp"]}>
        <Sidebar appConfig={mockAppConfig} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Sessions")).toBeInTheDocument();
    expect(screen.getByText("Gateways")).toBeInTheDocument();
    expect(screen.getByText("Messages")).toBeInTheDocument();
  });

  it("names the config store and only calls it connected once it answered", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    renderWithProviders(
      <MemoryRouter initialEntries={["/"]}>
        <Sidebar appConfig={mockAppConfig} />
      </MemoryRouter>,
      queryClient,
    );

    expect(screen.getByText("localhost:8000")).toBeInTheDocument();
    expect(screen.getByText("Connecting")).toBeInTheDocument();
    // The sidebar only watches the shell's query, it never fetches itself.
    expect(loadConfig).not.toHaveBeenCalled();

    const key = ["test", "gui_app_config"];
    act(() => void queryClient.setQueryData(key, []));
    expect(await screen.findByText("Connected")).toBeInTheDocument();

    loadConfig.mockRejectedValueOnce(new Error("connection refused"));
    await act(() =>
      queryClient.fetchQuery({ queryKey: key, queryFn: loadConfig }).catch(
        () => undefined, // surfaced through the query state
      ),
    );
    expect(await screen.findByText("Not reachable")).toBeInTheDocument();
    expect(screen.queryByText("Connected")).toBeNull();
  });

  it("opens the Add Application dialog when Create button is clicked", async () => {
    renderWithProviders(
      <MemoryRouter initialEntries={["/"]}>
        <Sidebar appConfig={mockAppConfig} />
      </MemoryRouter>,
    );

    const createBtn = screen.getByRole("button", { name: /create/i });
    await userEvent.click(createBtn);

    expect(screen.getAllByText("Select Group").length).toBeGreaterThan(0);
  });
});
