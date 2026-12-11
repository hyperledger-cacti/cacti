import { LoggerProvider, LogLevelDesc } from "@hyperledger-cacti/cactus-common";
import type { NetworkId } from "../../services/network-identification/chainid-list";
import {
  GetRoutes200Response,
  GetRoutes200ResponseRoutesInner,
  GetRoutes200ResponseRoutesInnerModeEnum,
} from "../../generated/gateway-client/typescript-axios/api";
import { GatewayOrchestrator } from "../../services/gateway/gateway-orchestrator";
import { SATPManager } from "../../services/gateway/satp-manager";

export type RouteNetworkQueryParam =
  | string
  | { id?: string; ledgerType?: string };

export interface GetRoutesRequestParams {
  fromNetworkID?: RouteNetworkQueryParam;
  toDLTNetwork?: RouteNetworkQueryParam;
  fromAmount?: string;
  fromToken?: string;
  toToken?: string;
  fromAddress?: string;
  toAddress?: string;
}

interface NetworkFilter {
  id?: string;
  ledgerType?: string;
}

function parseNetworkFilter(
  value?: RouteNetworkQueryParam,
): NetworkFilter | undefined {
  if (!value) {
    return undefined;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return undefined;
    }
    try {
      const parsed = JSON.parse(trimmed) as {
        id?: unknown;
        ledgerType?: unknown;
      };
      if (parsed && typeof parsed === "object") {
        return {
          id: typeof parsed.id === "string" ? parsed.id : undefined,
          ledgerType:
            typeof parsed.ledgerType === "string"
              ? parsed.ledgerType
              : undefined,
        };
      }
    } catch {
      // Plain network ID string when not JSON-encoded.
    }
    return { id: trimmed };
  }
  const id = typeof value.id === "string" ? value.id : undefined;
  const ledgerType =
    typeof value.ledgerType === "string" ? value.ledgerType : undefined;
  if (!id && !ledgerType) {
    return undefined;
  }
  return { id, ledgerType };
}

function matchesNetworkFilter(
  ledger: NetworkId,
  filter?: NetworkFilter,
): boolean {
  if (!filter) {
    return true;
  }
  if (filter.id && ledger.id !== filter.id) {
    return false;
  }
  if (filter.ledgerType && ledger.ledgerType !== filter.ledgerType) {
    return false;
  }
  return true;
}

function isSameLedger(a: NetworkId, b: NetworkId): boolean {
  return a.id === b.id && a.ledgerType === b.ledgerType;
}

export async function executeGetRoutes(
  logLevel: LogLevelDesc,
  req: GetRoutesRequestParams | undefined,
  manager: SATPManager,
  orchestrator: GatewayOrchestrator,
): Promise<GetRoutes200Response> {
  const fnTag = "executeGetRoutes()";
  const logger = LoggerProvider.getOrCreate({
    label: fnTag,
    level: logLevel,
  });

  if (!manager) {
    throw new Error(`${fnTag}, SATPManager is not defined`);
  }

  logger.info(`${fnTag}, Computing available SATP routes`);

  const loadedLedgers = manager.getLoadedLedgers() ?? [];
  const fromFilter = parseNetworkFilter(req?.fromNetworkID);
  const toFilter = parseNetworkFilter(req?.toDLTNetwork);
  const localGatewayID = orchestrator?.ourGateway?.id ?? "unknown-gateway";
  const fromAmount =
    typeof req?.fromAmount === "string" && req.fromAmount.trim() !== ""
      ? req.fromAmount.trim()
      : undefined;

  const destinationTargets: Array<{
    gatewayID: string;
    ledger: NetworkId;
  }> = [];

  for (const toLedger of loadedLedgers) {
    destinationTargets.push({ gatewayID: localGatewayID, ledger: toLedger });
  }

  const channels = orchestrator?.getChannels?.();
  if (channels) {
    for (const channel of channels.values()) {
      for (const remoteLedger of channel.connectedDLTs ?? []) {
        destinationTargets.push({
          gatewayID: channel.toGatewayID || localGatewayID,
          ledger: remoteLedger,
        });
      }
    }
  }

  const routes: GetRoutes200ResponseRoutesInner[] = [];
  const seenRouteIds = new Set<string>();

  for (const fromLedger of loadedLedgers) {
    if (!matchesNetworkFilter(fromLedger, fromFilter)) {
      continue;
    }
    for (const target of destinationTargets) {
      if (isSameLedger(fromLedger, target.ledger)) {
        continue;
      }
      if (!matchesNetworkFilter(target.ledger, toFilter)) {
        continue;
      }
      const routeId = `${target.gatewayID}:${fromLedger.id}->${target.ledger.id}`;
      if (seenRouteIds.has(routeId)) {
        continue;
      }
      seenRouteIds.add(routeId);
      routes.push({
        id: routeId,
        gatewayID: target.gatewayID,
        mode: GetRoutes200ResponseRoutesInnerModeEnum.Transfer,
        fromDLTNetworkID: fromLedger.id,
        toDLTNetworkID: target.ledger.id,
        ...(fromAmount ? { fromAmount } : {}),
      });
    }
  }

  return { routes };
}
