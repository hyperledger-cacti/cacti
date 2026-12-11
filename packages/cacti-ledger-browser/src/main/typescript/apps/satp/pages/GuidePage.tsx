import DownloadIcon from "@mui/icons-material/Download";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import { useQuery } from "@tanstack/react-query";
import React from "react";

import { useNotification } from "../../../common/context/NotificationContext";
import PageTitle from "../../../components/ui/PageTitle";
import { SATP_APP_SETUP_GUIDE_URL, useSatpOptions } from "../hooks";
import { satpHealthQuery } from "../queries";
import { useSatpGatewayContext } from "../context/GatewayContext";

const MONOSPACE = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/** Copyable multi-line shell command block. */
function CommandBlock({ command }: { command: string }) {
  const { showNotification } = useNotification();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      showNotification("Copied command to clipboard", "success");
    } catch (error) {
      showNotification(`Could not copy command: ${error}`, "error");
    }
  };

  return (
    <Stack
      direction="row"
      alignItems="flex-start"
      spacing={0.5}
      sx={{ width: "100%" }}
    >
      <Box
        component="pre"
        sx={{
          fontFamily: MONOSPACE,
          fontSize: 13,
          margin: 0,
          padding: 1.5,
          borderRadius: 1,
          // Design system code block: ink-900 canvas (both themes).
          bgcolor: "code.background",
          color: "code.foreground",
          overflowX: "auto",
          flex: 1,
          minWidth: 0,
        }}
      >
        {command}
      </Box>
      <IconButton size="small" aria-label="copy command" onClick={copy}>
        <ContentCopyIcon fontSize="inherit" />
      </IconButton>
    </Stack>
  );
}

function Step({
  index,
  title,
  children,
}: {
  index: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Chip size="small" color="primary" label={index} />
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
      </Stack>
      <Stack spacing={1.5} sx={{ paddingLeft: 5.5 }}>
        {children}
      </Stack>
    </Stack>
  );
}

/**
 * Short in-app setup guide: live gateway status for the configured
 * instance plus the three commands/steps to get from nothing to a
 * populated sessions table. The docs page linked at the bottom carries
 * the full guide (deployment, security, trust model).
 */
export default function GuidePage() {
  const options = useSatpOptions();
  const { isPending, isError, data } = useQuery(satpHealthQuery(options));
  const isReachable = data !== undefined && !isError;
  const { demoMode, setDemoMode } = useSatpGatewayContext();

  return (
    <Box>
      <PageTitle>Setup Guide</PageTitle>

      {!demoMode && (
        <Alert
          severity="info"
          sx={{ marginBottom: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setDemoMode(true)}
            >
              Try demo mode
            </Button>
          }
        >
          Just exploring? Demo mode shows a bundled example of two gateways and
          three transfers without contacting anything (the{" "}
          <strong>Live data | Demo</strong> switch in the toolbar).
        </Alert>
      )}

      <Card variant="outlined" sx={{ marginBottom: 3 }}>
        <CardContent>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              This instance
            </Typography>
            {isPending ? (
              <Chip
                size="small"
                variant="outlined"
                color="info"
                label="checking gateway..."
              />
            ) : isReachable ? (
              <Chip size="small" color="success" label="gateway reachable" />
            ) : (
              <Chip
                size="small"
                color="warning"
                label="gateway unreachable — backing off"
              />
            )}
          </Stack>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ marginTop: 1 }}
          >
            Gateway endpoint: <code>{options.gatewayUrl}</code>
            {options.prometheusUrl ? (
              <>
                {" · "}Prometheus: <code>{options.prometheusUrl}</code>
              </>
            ) : null}
            . Switch gateways or add more with <strong>Manage gateways</strong>{" "}
            in the toolbar above; the app card&apos;s configure dialog on the
            home page edits the stored options.
          </Typography>
        </CardContent>
      </Card>

      {!isPending && !isReachable && (
        <Alert severity="info" variant="outlined" sx={{ marginBottom: 3 }}>
          The gateway is not reachable yet — follow the steps below; the status
          above turns green as soon as the healthcheck answers.
        </Alert>
      )}

      <Stack spacing={3}>
        <Step index={1} title="Start a SATP Hermes gateway (with Prometheus)">
          <Typography variant="body2">
            The gateway&apos;s example configuration connects to an Ethereum
            test network on port 8545, and the gateway does not start without
            one:
          </Typography>
          <CommandBlock
            command={
              "docker run -d --rm --name satp-ethereum-ledger -p 127.0.0.1:8545:8545 \\\n" +
              "  --entrypoint anvil ghcr.io/foundry-rs/foundry:v1.5.1 --host 0.0.0.0"
            }
          />
          <Typography variant="body2">
            Then, from the repository root (first build takes a few minutes; the
            compose also starts Grafana on :3000 and Prometheus on :9090 — the
            gateway REST API is published on host port 3012):
          </Typography>
          <CommandBlock
            command={
              "docker compose --project-directory ./packages/cactus-plugin-satp-hermes \\\n" +
              "  -f ./packages/cactus-plugin-satp-hermes/docker-compose-satp.yml up -d --build"
            }
          />
          <Typography variant="body2">
            Verify (expect <code>{'{"status":"AVAILABLE"}'}</code>):
          </Typography>
          <CommandBlock
            command={
              "curl http://localhost:3012/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/healthcheck"
            }
          />
        </Step>

        <Step index={2} title="Point this app at your gateways">
          <Typography variant="body2">
            Open <strong>Manage gateways</strong> in the toolbar and add the
            gateway at <code>http://localhost:3012</code> (the compose publishes
            the gateway OAPI port 4010 on host 3012). For a cross-chain
            transfer, add the counterparty gateway too: sessions are looked up
            on every gateway, so both sides of a transfer appear together and
            the session page compares them. <strong>Save to app config</strong>{" "}
            stores the list for every viewer (otherwise it stays in this
            browser).
          </Typography>
          <Typography variant="body2">
            Optionally set a Prometheus URL (<code>http://localhost:9090</code>)
            in the app options to light up the Overview metrics and per-session
            gas usage. The stored options accept any number of gateways:
          </Typography>
          <CommandBlock
            command={JSON.stringify(
              {
                gatewayUrl: "http://localhost:4010",
                counterpartyGatewayUrl: "http://localhost:4110",
                gateways: [
                  { name: "Third gateway", url: "http://localhost:4210" },
                ],
                prometheusUrl: "http://localhost:9090",
              },
              null,
              2,
            )}
          />
        </Step>

        <Step index={3} title="Run transfers and watch them appear">
          <Typography variant="body2">
            Sessions appear as the gateway executes transfers. The dockerized
            integration suite runs real end-to-end transfers (spins Besu,
            Go-Ethereum and Postgres containers; budget 30–60 minutes):
          </Typography>
          <CommandBlock
            command={
              "corepack yarn workspace @hyperledger-cacti/cactus-plugin-satp-hermes \\\n" +
              "  test:integration:docker-local"
            }
          />
          <Typography variant="body2">
            The sessions table auto-refreshes (pause it or change the interval
            in the toolbar; it backs off while a gateway is down). Click a row
            for the cross-gateway view, audit timeline, verified proofs, failure
            analysis, transfer path and the JSON audit bundle export{" "}
            <DownloadIcon sx={{ fontSize: 14, verticalAlign: "middle" }} />.
          </Typography>
        </Step>

        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            size="small"
            href="https://hyperledger-cacti.github.io/cacti/latest/cactus/ledger-browser/plugin-apps/satp-inspector/"
            target="_blank"
            rel="noopener"
          >
            Full documentation
          </Button>
          <Button
            variant="text"
            size="small"
            href={SATP_APP_SETUP_GUIDE_URL}
            target="_blank"
            rel="noopener"
          >
            Setup reference
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
