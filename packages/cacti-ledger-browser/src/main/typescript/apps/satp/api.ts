/**
 * Hand-written minimal typed client for the SATP Hermes gateway admin OAPI
 * (endpoint subset used by this app) plus the Prometheus HTTP API helpers
 * used by the Overview page.
 *
 * The client mirrors the auto-generated `AdminApi` of the plugin package
 * (`generated/gateway-client/typescript-axios`) but lives entirely in this
 * app so that the ledger-browser stays standalone (zero workspace
 * dependencies) and the browser bundle stays free of Node-only plugin code.
 *
 * The gateway OAPI server allows cross-origin requests and needs no
 * authentication, so the browser can call it directly.
 */
import axios, {
  isAxiosError,
  type AxiosRequestConfig,
  type AxiosResponse,
} from "axios";

import {
  type SatpAppOptions,
  type SatpAuditEntry,
  type SatpAuditResponse,
  type SatpHealthcheckResponse,
  type SatpSessionProof,
  type SatpSessionProofsResponse,
  type SatpSessionStatusResponse,
  type SatpSupportedLedgersResponse,
} from "./types";
import { demoSideOf } from "./demo/demo-data";
import { DemoSatpAdminApi } from "./demo/demo-api";

/**
 * Endpoint prefix of the SATP Hermes gateway OAPI (paths from the plugin's
 * OpenAPI spec in `packages/cactus-plugin-satp-hermes/src/main/yml/bol/`).
 */
const SATP_OAPI_PREFIX = "/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes";

/** `http://host:1/` + `/path` must not become `http://host:1//path`. */
function stripTrailingSlashes(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

/**
 * Percent-encodes every reserved character of a query parameter. axios
 * deliberately leaves `:`, `$` and `,` as they are, but the gateway's
 * OpenAPI validation answers 400 to reserved characters in a query - and
 * every audit request carries ISO 8601 timestamps, which contain colons.
 */
function encodeQueryValue(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** The admin endpoints the inspector reads (real gateway or demo data). */
export interface SatpAdminApi {
  getHealthCheck(): Promise<AxiosResponse<SatpHealthcheckResponse>>;
  getSessionIds(): Promise<AxiosResponse<string[]>>;
  getStatus(
    sessionId: string,
  ): Promise<AxiosResponse<SatpSessionStatusResponse>>;
  getSupportedLedgers(): Promise<AxiosResponse<SatpSupportedLedgersResponse>>;
  performAudit(
    startTimestamp: string,
    endTimestamp?: string,
  ): Promise<AxiosResponse<SatpAuditResponse>>;
  getSessionProofs(
    sessionIds: string[],
  ): Promise<AxiosResponse<SatpSessionProofsResponse>>;
}

/**
 * Minimal typed axios client for the admin endpoints of the SATP Hermes
 * gateway OAPI. Only GET endpoints; query parameters are per the OpenAPI
 * spec (note the capitalized `SessionID`).
 */
export class SatpGatewayAdminApi implements SatpAdminApi {
  private readonly basePath: string;

  constructor(options: { basePath?: string } = {}) {
    this.basePath = stripTrailingSlashes(options.basePath ?? "");
  }

  private get<T>(
    path: string,
    config: AxiosRequestConfig = {},
  ): Promise<AxiosResponse<T>> {
    return axios.get<T>(`${this.basePath}${path}`, {
      ...config,
      paramsSerializer: { encode: encodeQueryValue },
    });
  }

  /** Liveness of the gateway OAPI server. */
  getHealthCheck(
    config: AxiosRequestConfig = {},
  ): Promise<AxiosResponse<SatpHealthcheckResponse>> {
    return this.get(`${SATP_OAPI_PREFIX}/healthcheck`, config);
  }

  /** IDs of all SATP transfer sessions known to the gateway. */
  getSessionIds(
    config: AxiosRequestConfig = {},
  ): Promise<AxiosResponse<string[]>> {
    return this.get(`${SATP_OAPI_PREFIX}/get-sessions-ids`, config);
  }

  /** Current status of one SATP transfer session. */
  getStatus(
    sessionId: string,
    config: AxiosRequestConfig = {},
  ): Promise<AxiosResponse<SatpSessionStatusResponse>> {
    return this.get(`${SATP_OAPI_PREFIX}/status`, {
      ...config,
      params: { SessionID: sessionId, ...config.params },
    });
  }

  /** Ledger types supported by this gateway. */
  getSupportedLedgers(
    config: AxiosRequestConfig = {},
  ): Promise<AxiosResponse<SatpSupportedLedgersResponse>> {
    return this.get(`${SATP_OAPI_PREFIX}/supported-ledgers`, config);
  }

  /** Audit log entries of a time window (ISO 8601 bounds). */
  performAudit(
    startTimestamp: string,
    endTimestamp?: string,
    config: AxiosRequestConfig = {},
  ): Promise<AxiosResponse<SatpAuditResponse>> {
    return this.get(`${SATP_OAPI_PREFIX}/audit`, {
      ...config,
      // axios omits query params whose value is undefined.
      params: { startTimestamp, endTimestamp, ...config.params },
    });
  }

  /** Signature-verified proofs of the given sessions (comma-separated IDs). */
  getSessionProofs(
    sessionIds: string[],
    config: AxiosRequestConfig = {},
  ): Promise<AxiosResponse<SatpSessionProofsResponse>> {
    return this.get(`${SATP_OAPI_PREFIX}/proofs`, {
      ...config,
      params: { sessionIds: sessionIds.join(","), ...config.params },
    });
  }
}

/**
 * Creates a gateway admin API client for the given instance options.
 * The endpoint paths in the OpenAPI spec already include the
 * `/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes` prefix, so the
 * base path is just the server origin.
 */
export function createSatpAdminApi(
  options: Pick<SatpAppOptions, "gatewayUrl">,
): SatpAdminApi {
  // Demo mode gateways (reserved `.invalid` addresses) are served from the
  // bundled demo data: no network request ever leaves for them.
  const demoSide = demoSideOf(options.gatewayUrl);
  if (demoSide) {
    return new DemoSatpAdminApi(demoSide);
  }
  return new SatpGatewayAdminApi({ basePath: options.gatewayUrl });
}

export async function fetchSessionIds(api: SatpAdminApi): Promise<string[]> {
  const response = await api.getSessionIds();
  return response.data;
}

export async function fetchSessionStatus(
  api: SatpAdminApi,
  sessionId: string,
): Promise<SatpSessionStatusResponse> {
  const response = await api.getStatus(sessionId);
  return response.data;
}

export async function fetchAuditEntries(
  api: SatpAdminApi,
  startTimestampMs: number,
  endTimestampMs?: number,
): Promise<SatpAuditEntry[]> {
  const response = await api.performAudit(
    new Date(startTimestampMs).toISOString(),
    endTimestampMs ? new Date(endTimestampMs).toISOString() : undefined,
  );
  return response.data.auditEntries?.entries ?? [];
}

/**
 * Session proofs, or `null` when the gateway does not offer `GET /proofs`
 * (older gateway versions answer 404). Malformed entries are dropped.
 */
export async function fetchSessionProofs(
  api: SatpAdminApi,
  sessionIds: string[],
): Promise<SatpSessionProof[] | null> {
  try {
    const response = await api.getSessionProofs(sessionIds);
    const proofs = response.data?.proofs;
    if (!Array.isArray(proofs)) {
      return [];
    }
    return proofs.filter(
      (proof): proof is SatpSessionProof =>
        Boolean(proof) &&
        typeof proof === "object" &&
        typeof proof.sessionId === "string" &&
        typeof proof.claim === "string" &&
        typeof proof.signedClaim === "string" &&
        Boolean(proof.step) &&
        typeof proof.step === "object" &&
        typeof proof.step.tag === "string",
    );
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function fetchSupportedLedgers(
  api: SatpAdminApi,
): Promise<string[]> {
  const response = await api.getSupportedLedgers();
  return response.data.supportedLedgers;
}

export async function fetchGatewayHealth(api: SatpAdminApi): Promise<string> {
  const response = await api.getHealthCheck();
  return response.data.status ?? "UNKNOWN";
}

export interface PromSeriesPoint {
  /** Epoch milliseconds. */
  timestampMs: number;
  value: number;
}

export interface PromRangeSeries {
  /** Human readable series name (metric name + distinguishing labels). */
  name: string;
  points: PromSeriesPoint[];
}

interface PromQueryResponse {
  status: string;
  data?: {
    resultType: string;
    result: Array<{
      metric?: Record<string, string>;
      values?: Array<[number, string]>;
      value?: [number, string];
    }>;
  };
}

function formatPromSeriesName(
  metric: Record<string, string> | undefined,
  fallback: string,
): string {
  if (!metric) {
    return fallback;
  }
  const { __name__: name, ...labels } = metric;
  const labelPart = Object.entries(labels)
    .map(([key, value]) => `${key}=${value}`)
    .join(",");
  return labelPart ? `${name ?? fallback}{${labelPart}}` : name ?? fallback;
}

/**
 * Instant (vector) Prometheus query. Returns `null` when the query has no
 * result (e.g. counters that only exist after the first increment). Must
 * not return `undefined` - react-query rejects undefined query results.
 */
export async function fetchPromInstant(
  prometheusUrl: string,
  query: string,
): Promise<number | null> {
  const response = await axios.get<PromQueryResponse>(
    `${stripTrailingSlashes(prometheusUrl)}/api/v1/query`,
    { params: { query } },
  );
  const sample = response.data.data?.result?.[0];
  if (!sample?.value) {
    return null;
  }
  const parsed = Number(sample.value[1]);
  // Prometheus answers "NaN" for empty histogram divisions - treat as no data.
  return Number.isFinite(parsed) ? parsed : null;
}

/** Range query, returns one named series with timestamped numeric values. */
export async function fetchPromRange(
  prometheusUrl: string,
  query: string,
  startTimestampMs: number,
  endTimestampMs: number,
  stepSeconds: number,
): Promise<PromRangeSeries[]> {
  const response = await axios.get<PromQueryResponse>(
    `${stripTrailingSlashes(prometheusUrl)}/api/v1/query_range`,
    {
      params: {
        query,
        start: startTimestampMs / 1000,
        end: endTimestampMs / 1000,
        step: stepSeconds,
      },
    },
  );
  return (response.data.data?.result ?? []).map((series) => ({
    name: formatPromSeriesName(series.metric, query),
    points: (series.values ?? []).map(([seconds, value]) => ({
      timestampMs: seconds * 1000,
      value: Number(value),
    })),
  }));
}
