import { useMemo, useState, type ReactNode } from "react";
import {
  useRoutes,
  BrowserRouter,
  RouteObject,
  Outlet,
  useLocation,
} from "react-router-dom";
import CssBaseline from "@mui/material/CssBaseline";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
// import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { createCactiThemeOptions } from "./theme";
import {
  UiPreferencesProvider,
  useUiPreferences,
} from "./common/context/UiPreferencesContext";
import ContentLayout from "./components/Layout/ContentLayout";
import HeaderBar from "./components/Layout/HeaderBar";
import Sidebar from "./components/Layout/Sidebar";
import HomePage from "./pages/home/HomePage";
import { AppInstance } from "./common/types/app";
import { patchAppRoutePath } from "./common/utils";
import { NotificationProvider } from "./common/context/NotificationContext";
import { guiAppConfig } from "./common/queries";
import { getLedgerBrowserConfig } from "./common/runtime-config";
import createApplications from "./common/createApplications";
import ConnectionFailedDialog from "./components/ConnectionFailedDialog/ConnectionFailedDialog";
import ErrorBoundary from "./components/ui/ErrorBoundary";

/**
 * Create header bar for each app based on app menuEntries field in config.
 */
function getHeaderBarRoutes(appConfig: AppInstance[]) {
  const headerRoutesConfig = appConfig.map((app) => {
    return {
      key: app.path,
      path: `${app.path}/*`,
      element: (
        <HeaderBar
          path={app.path}
          menuEntries={app.menuEntries}
          appDocumentationURL={app.appDocumentationURL}
          appName={app.instanceName}
        />
      ),
    };
  });
  headerRoutesConfig.push({
    key: "home",
    path: `*`,
    element: (
      <HeaderBar
        appDocumentationURL="https://hyperledger-cacti.github.io/cacti/latest/"
        appName="Overview"
      />
    ),
  });
  return useRoutes(headerRoutesConfig);
}

/**
 * Crash guard around one app's routes. A throwing plugin-app page must not
 * take the shell (header, navigation, other apps) down with it, and moving
 * to another page of the app clears the error (reset on pathname change).
 */
function AppRouteBoundary({ app }: { app: AppInstance }) {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary
      contextLabel={app.instanceName}
      setupGuideURL={app.appSetupGuideURL}
      resetKey={pathname}
    >
      <Outlet context={app.options} />
    </ErrorBoundary>
  );
}

/**
 * Create content routes
 */
function getContentRoutes(appConfig: AppInstance[]) {
  const appRoutes: RouteObject[] = appConfig.map((app) => {
    return {
      key: app.path,
      path: app.path,
      // Crash guard: a throwing plugin-app page must not take the shell
      // (header, navigation, other apps) down with it.
      // Keyed per app: React Router does not key route elements, so
      // without it every app would share one boundary (and one subtree,
      // including per-instance state) and a crash would stick across apps.
      element: <AppRouteBoundary key={app.path} app={app} />,
      children: app.routes.map((route) => {
        return {
          key: route.path,
          path: patchAppRoutePath(app.path, route.path),
          element: route.element,
          children: route.children,
        };
      }),
    };
  });

  // Include landing / welcome page
  appRoutes.push({
    index: true,
    element: <HomePage appConfig={appConfig} />,
  });

  return useRoutes([
    {
      path: "/",
      element: <ContentLayout />,
      children: appRoutes,
    },
  ]);
}

export function App() {
  // One attempt, no background retry loop: if the store is unreachable the
  // user sees it at once and decides when to retry (or changes the store in
  // Settings) instead of the shell silently probing it again and again.
  const { isError, isPending, isFetching, data, refetch } = useQuery({
    ...guiAppConfig(),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [dialogDismissed, setDialogDismissed] = useState(false);

  // The shell (sidebar, header, routes) is always rendered - a config store
  // outage is surfaced as a dismissible dialog plus a persistent inline
  // banner instead of replacing the whole screen. This also keeps the hook
  // call order (`useRoutes` below) stable across error/success renders.
  const appConfig = createApplications(isError ? undefined : data);

  const headerRoutes = getHeaderBarRoutes(appConfig);
  const contentRoutes = getContentRoutes(appConfig);

  const retry = () => {
    void refetch();
  };

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
      }}
    >
      <Sidebar appConfig={appConfig} />
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          flexGrow: 1,
          minWidth: 0,
          minHeight: "100vh",
        }}
      >
        {headerRoutes}
        {isPending && (
          <Box sx={{ mx: 2, mt: 2 }} role="status">
            <LinearProgress />
            <Typography variant="caption" color="text.secondary">
              Connecting to the app configuration store at{" "}
              {getLedgerBrowserConfig().supabaseUrl}…
            </Typography>
          </Box>
        )}
        {isError && (
          <Alert
            severity="error"
            role="alert"
            sx={{ mx: 2, mt: 2 }}
            action={
              <>
                <Button
                  color="inherit"
                  size="small"
                  onClick={retry}
                  disabled={isFetching}
                >
                  Retry
                </Button>
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => setDialogDismissed(false)}
                >
                  Details
                </Button>
              </>
            }
          >
            Could not load the app configuration store. Installed apps are
            unavailable until the connection is restored.
          </Alert>
        )}
        <ConnectionFailedDialog
          open={isError && !dialogDismissed}
          onClose={() => setDialogDismissed(true)}
          onRetry={retry}
          retrying={isFetching}
        />
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            overflowY: "auto",
          }}
        >
          {contentRoutes}
        </Box>
      </Box>
    </Box>
  );
}

// React Query client
const queryClient = new QueryClient();

/** MUI theme for the viewer's color mode (Settings > Appearance). */
function ThemedShell({ children }: { children: ReactNode }) {
  const { colorMode } = useUiPreferences();
  const theme = useMemo(
    () => createTheme(createCactiThemeOptions(colorMode)),
    [colorMode],
  );
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}

export default function CactiLedgerBrowserApp() {
  return (
    <BrowserRouter>
      <UiPreferencesProvider>
        <ThemedShell>
          <QueryClientProvider client={queryClient}>
            <NotificationProvider>
              <CssBaseline />
              {/* Last-resort crash guard around the whole routed shell. */}
              <ErrorBoundary contextLabel="Cacti Ledger Browser">
                <App />
              </ErrorBoundary>
              {/* <ReactQueryDevtools initialIsOpen={false} /> */}
            </NotificationProvider>
          </QueryClientProvider>
        </ThemedShell>
      </UiPreferencesProvider>
    </BrowserRouter>
  );
}
