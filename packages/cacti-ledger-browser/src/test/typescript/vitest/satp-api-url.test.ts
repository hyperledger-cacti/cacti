/**
 * The URLs the gateway client really requests. The gateway validates
 * requests against its OpenAPI spec and answers 400 when a query value
 * contains an unencoded reserved character, which axios produces by default
 * (it leaves `:` and `,` alone). Uses a custom axios adapter instead of a
 * mock of `axios.get`, so the query string is the one axios would send.
 */
import axios, { type AxiosRequestConfig } from "axios";
import { describe, expect, it } from "vitest";

import { SatpGatewayAdminApi } from "../../../main/typescript/apps/satp/api";

/** Reserved characters of the gateway's validator (express-openapi-validator). */
const RESERVED = /[:/?#[\]@!$&'()*+,;=]/;

/** Runs a request and returns its path and raw (still encoded) parameters. */
async function requested(
  request: (
    api: SatpGatewayAdminApi,
    config: AxiosRequestConfig,
  ) => Promise<unknown>,
) {
  let url = "";
  await request(new SatpGatewayAdminApi({ basePath: "http://gw.test:4010/" }), {
    adapter: async (config) => {
      url = axios.getUri(config);
      return { data: {}, status: 200, statusText: "OK", headers: {}, config };
    },
  });
  const [path, query = ""] = url.split("?");
  const raw = Object.fromEntries(
    query.split("&").map((pair) => pair.split(/=(.*)/s).slice(0, 2)),
  ) as Record<string, string>;
  return { path, raw, decoded: new URLSearchParams(query) };
}

describe("gateway request URLs", () => {
  it("encodes the audit window's timestamps", async () => {
    const start = "2026-12-03T17:17:34.820Z";
    const end = "2026-12-10T17:17:34.820Z";
    const { raw, decoded } = await requested((api, config) =>
      api.performAudit(start, end, config),
    );
    expect(raw.startTimestamp).not.toMatch(RESERVED);
    expect(raw.endTimestamp).not.toMatch(RESERVED);
    expect(decoded.get("startTimestamp")).toBe(start);
    expect(decoded.get("endTimestamp")).toBe(end);
  });

  it("encodes session IDs", async () => {
    const id = "s:1/a,b(c)!*'";
    const status = await requested((api, config) => api.getStatus(id, config));
    expect(status.raw.SessionID).not.toMatch(RESERVED);
    expect(status.decoded.get("SessionID")).toBe(id);

    const proofs = await requested((api, config) =>
      api.getSessionProofs(["s-1", "s-2"], config),
    );
    expect(proofs.raw.sessionIds).not.toMatch(RESERVED);
    expect(proofs.decoded.get("sessionIds")).toBe("s-1,s-2");
  });

  it("joins the base URL and the path with a single slash", async () => {
    const { path } = await requested((api, config) =>
      api.getHealthCheck(config),
    );
    expect(path).toBe(
      "http://gw.test:4010/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/healthcheck",
    );
  });
});
