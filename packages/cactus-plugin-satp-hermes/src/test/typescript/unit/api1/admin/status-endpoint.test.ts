import "jest-extended";
import type { Request, Response } from "express";
import { executeGetStatus } from "../../../../../main/typescript/api1/admin/get-status-handler-service";
import { GetStatusEndpointV1 } from "../../../../../main/typescript/api1/admin/status-endpoint";
import type { BLODispatcher } from "../../../../../main/typescript/api1/dispatcher";
import type { StatusRequest } from "../../../../../main/typescript/generated/gateway-client/typescript-axios/api";
import type { SATPManager } from "../../../../../main/typescript/services/gateway/satp-manager";

const UNKNOWN_SESSION_ID = "unknown-session-id";

interface EndpointResult {
  status: jest.Mock;
  json: jest.Mock;
  getSession: jest.Mock;
}

/**
 * Sends a request through the real endpoint and the real status service. Only
 * the session lookup of the SATP manager is stubbed.
 */
async function callEndpoint(
  query: Record<string, string>,
  getSession: jest.Mock,
): Promise<EndpointResult> {
  const manager = { getSession } as unknown as SATPManager;
  const dispatcher = {
    GetStatus: (req: StatusRequest) => executeGetStatus("ERROR", req, manager),
  } as unknown as BLODispatcher;
  const endpoint = new GetStatusEndpointV1({ dispatcher, logLevel: "ERROR" });

  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  await endpoint.handleRequest(
    { query } as unknown as Request,
    { status, json } as unknown as Response,
  );
  return { status, json, getSession };
}

describe("GetStatusEndpointV1", () => {
  it("responds with 404 when the session does not exist", async () => {
    const { status, json, getSession } = await callEndpoint(
      { SessionID: UNKNOWN_SESSION_ID },
      jest.fn().mockReturnValue(undefined),
    );

    expect(getSession).toHaveBeenCalledWith(UNKNOWN_SESSION_ID);
    expect(status).toHaveBeenCalledExactlyOnceWith(404);
    expect(json).toHaveBeenCalledExactlyOnceWith({
      message: "NotFound",
      error: expect.stringMatching(/unknown-session-id.*Session not found/),
    });
  });

  it("responds with 400 when the SessionID parameter is missing", async () => {
    const { status, getSession } = await callEndpoint({}, jest.fn());

    expect(getSession).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledExactlyOnceWith(400);
  });

  it("responds with 500 when the session exists but holds no data", async () => {
    const { status } = await callEndpoint(
      { SessionID: "empty-session-id" },
      jest.fn().mockReturnValue({
        hasClientSessionData: () => false,
        hasServerSessionData: () => false,
      }),
    );

    expect(status).toHaveBeenCalledExactlyOnceWith(500);
  });

  it("responds with 500 when the session lookup fails unexpectedly", async () => {
    const { status } = await callEndpoint(
      { SessionID: "any-session-id" },
      jest.fn().mockImplementation(() => {
        throw new Error("lookup failed");
      }),
    );

    expect(status).toHaveBeenCalledExactlyOnceWith(500);
  });
});
