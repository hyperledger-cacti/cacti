/**
 * In-memory implementation of the gateway admin API for demo mode: answers
 * the same calls as a real SATP Hermes gateway from the bundled demo data,
 * without any network request.
 */
import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";

import type { SatpAdminApi } from "../api";
import type {
  SatpAuditResponse,
  SatpHealthcheckResponse,
  SatpSessionProofsResponse,
  SatpSessionStatusResponse,
  SatpSupportedLedgersResponse,
} from "../types";
import {
  demoAuditEntries,
  demoProofs,
  demoSessionIds,
  demoStatus,
  demoSupportedLedgers,
  type DemoSide,
} from "./demo-data";

function respond<T>(data: T, status = 200): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 200 ? "OK" : "Not Found",
    headers: {},
    config: { headers: new AxiosHeaders() },
  };
}

/** Same shape as the error axios raises for a 404 from a real gateway. */
function notFound(message: string): AxiosError {
  return new AxiosError(
    message,
    AxiosError.ERR_BAD_REQUEST,
    undefined,
    undefined,
    respond({ message }, 404),
  );
}

export class DemoSatpAdminApi implements SatpAdminApi {
  constructor(private readonly side: DemoSide) {}

  async getHealthCheck(): Promise<AxiosResponse<SatpHealthcheckResponse>> {
    return respond({ status: "AVAILABLE" });
  }

  async getSessionIds(): Promise<AxiosResponse<string[]>> {
    return respond(demoSessionIds(this.side));
  }

  async getStatus(
    sessionId: string,
  ): Promise<AxiosResponse<SatpSessionStatusResponse>> {
    const status = demoStatus(this.side, sessionId);
    if (!status) {
      throw notFound(`unknown session ${sessionId}`);
    }
    return respond(status);
  }

  async getSupportedLedgers(): Promise<
    AxiosResponse<SatpSupportedLedgersResponse>
  > {
    return respond({ supportedLedgers: demoSupportedLedgers(this.side) });
  }

  async performAudit(): Promise<AxiosResponse<SatpAuditResponse>> {
    return respond({ auditEntries: { entries: demoAuditEntries(this.side) } });
  }

  async getSessionProofs(
    sessionIds: string[],
  ): Promise<AxiosResponse<SatpSessionProofsResponse>> {
    return respond({ proofs: demoProofs(this.side, sessionIds) });
  }
}
