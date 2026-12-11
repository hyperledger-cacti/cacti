/**
 * Compliance export of one session's audit evidence: everything the
 * inspector knows about a transfer, serialized to a standalone JSON file.
 *
 * The bundle is self-describing (schema version, creation time, source
 * gateway and the audit interval it covers) so archived exports remain
 * interpretable. The export is evidence, not a report: every timeline entry
 * carries the gateway's original data string next to the parsed snapshot.
 */
import {
  collectLatestClaims,
  type SatpSessionDetail,
  type SatpStatusInput,
} from "./transform";

export const AUDIT_BUNDLE_SCHEMA_VERSION = "cacti.satp.auditBundle.v1";

export interface AuditBundle {
  schemaVersion: string;
  /** ISO 8601 creation time of the export. */
  generatedAt: string;
  sessionId: string;
  /**
   * The gateway this evidence comes from. Both sides of a transfer log the
   * same session, so this is what tells two exports apart.
   */
  gateway: { url: string; name?: string };
  /**
   * The audit interval requested from the gateway (ISO 8601). What the
   * gateway no longer stores for that interval cannot be in the bundle.
   */
  auditWindow: { start: string; end: string };
  status?: {
    status?: string;
    substatus?: string;
    stage?: string;
    startTime?: string;
  };
  eventCount: number;
  /** Proofs/claims merged across the timeline (highest sequence wins). */
  claims: Record<string, unknown>;
  timeline: Array<{
    sequenceNumber: number;
    auditEntryId?: string;
    type: string;
    operation: string;
    /** ISO 8601 event time; omitted when the entry had none. */
    timestamp?: string;
    /**
     * Session data exactly as the gateway logged it (a JSON string, kept
     * verbatim: it may be malformed or hold numbers JSON.parse would round).
     */
    data?: string;
    /** `data` parsed for convenience; absent when it is not a JSON object. */
    snapshot?: unknown;
  }>;
}

/** Where the exported evidence comes from. */
export interface AuditBundleSource {
  gateway: { url: string; name?: string };
  /** Audit interval requested from the gateway, epoch milliseconds. */
  auditWindow: { startMs: number; endMs: number };
}

/**
 * Builds the export payload from the session detail view model. `nowMs`
 * exists for deterministic tests.
 */
export function buildAuditBundle(
  detail: SatpSessionDetail,
  status: SatpStatusInput | undefined,
  source: AuditBundleSource,
  nowMs: number = Date.now(),
): AuditBundle {
  return {
    schemaVersion: AUDIT_BUNDLE_SCHEMA_VERSION,
    generatedAt: new Date(nowMs).toISOString(),
    sessionId: detail.sessionId,
    gateway: { url: source.gateway.url, name: source.gateway.name },
    auditWindow: {
      start: new Date(source.auditWindow.startMs).toISOString(),
      end: new Date(source.auditWindow.endMs).toISOString(),
    },
    status: status
      ? {
          status: status.status,
          substatus: status.substatus,
          stage: status.stage,
          startTime: status.startTime,
        }
      : undefined,
    eventCount: detail.events.length,
    claims: collectLatestClaims(detail.events) as Record<string, unknown>,
    timeline: detail.events.map((event) => ({
      sequenceNumber: event.sequenceNumber,
      auditEntryId: event.auditEntryId,
      type: event.type,
      operation: event.operation,
      timestamp:
        event.timestampMs !== undefined
          ? new Date(event.timestampMs).toISOString()
          : undefined,
      data: event.rawData,
      snapshot: event.snapshot,
    })),
  };
}

/**
 * Triggers a browser download of `data` as pretty-printed JSON. Kept as a
 * standalone function so components stay render-only and the flow is
 * testable with a `URL.createObjectURL` spy.
 */
export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
