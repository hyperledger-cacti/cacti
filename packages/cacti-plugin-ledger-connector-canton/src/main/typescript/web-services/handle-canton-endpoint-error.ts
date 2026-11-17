import type { Response } from "express";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  GatewayTimeoutError,
  NotImplementedError,
  PayloadTooLargeError,
  ServiceUnavailableError,
} from "http-errors-enhanced-cjs";

import type { Logger } from "@hyperledger-cacti/cactus-common";

import { CantonLedgerError } from "../canton-ledger-error";

export interface IHandleCantonEndpointErrorOptions {
  readonly error: unknown;
  readonly errorMsg: string;
  readonly log: Logger;
  readonly res: Response;
}

type SafeConnectorError =
  | BadRequestError
  | ConflictError
  | ForbiddenError
  | GatewayTimeoutError
  | NotImplementedError
  | PayloadTooLargeError
  | ServiceUnavailableError;

function isSafeConnectorError(error: unknown): error is SafeConnectorError {
  return (
    error instanceof BadRequestError ||
    error instanceof ConflictError ||
    error instanceof ForbiddenError ||
    error instanceof GatewayTimeoutError ||
    error instanceof NotImplementedError ||
    error instanceof PayloadTooLargeError ||
    error instanceof ServiceUnavailableError
  );
}

/**
 * Converts connector failures into safe REST responses without inspecting or
 * serializing the original Wallet SDK error. SDK errors can contain HTTP
 * headers and token-provider state, including credentials.
 */
export function handleCantonEndpointError(
  options: Readonly<IHandleCantonEndpointErrorOptions>,
): void {
  if (options.error instanceof CantonLedgerError) {
    // Only the status, a fixed message, and Canton's constant error code are
    // returned; the ledger's cause and context are never serialized.
    options.log.debug(
      options.errorMsg,
      `Canton ledger rejected the request with ${options.error.cantonErrorCode} (HTTP ${options.error.statusCode}).`,
    );
    options.res.status(options.error.statusCode).json({
      message: options.error.message,
      cantonErrorCode: options.error.cantonErrorCode,
    });
    return;
  }
  if (isSafeConnectorError(options.error)) {
    options.log.debug(
      options.errorMsg,
      `Canton connector rejected the request with HTTP ${options.error.statusCode}.`,
    );
    options.res.status(options.error.statusCode).json({
      message: options.error.message,
    });
    return;
  }

  options.log.error(
    options.errorMsg,
    "Canton Wallet SDK error details were suppressed.",
  );
  options.res.status(502).json({
    message: "Canton ledger operation failed.",
  });
}
