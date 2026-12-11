import type { Express, Request, Response } from "express";

import {
  IWebServiceEndpoint,
  IExpressRequestHandler,
  IEndpointAuthzOptions,
} from "@hyperledger-cacti/cactus-core-api";
import {
  Logger,
  Checks,
  IAsyncProvider,
  LoggerProvider,
} from "@hyperledger-cacti/cactus-common";
import {
  handleRestEndpointException,
  registerWebServiceEndpoint,
} from "@hyperledger-cacti/cactus-core";
import createHttpError from "http-errors";

import OAS from "../../../json/oapi-api1-bundled.json";
import { CancelRequest } from "../../generated/gateway-client/typescript-axios/api";
import { IRequestOptions } from "../../core/types";
import { SATPInternalError } from "../../core/errors/satp-errors";
import { SATPErrorType } from "../../core/errors/satp-error-type";
import { getEnumKeyByValue } from "../../services/utils";

export class CancelEndpointV1 implements IWebServiceEndpoint {
  public static readonly CLASS_NAME = "CancelEndpointV1";

  private readonly log: Logger;

  public get className(): string {
    return CancelEndpointV1.CLASS_NAME;
  }

  constructor(public readonly options: IRequestOptions) {
    const fnTag = `${this.className}#constructor()`;
    Checks.truthy(options, `${fnTag} arg options`);
    Checks.truthy(options.dispatcher, `${fnTag} arg options.dispatcher`);

    const level = this.options.logLevel || "INFO";
    const label = this.className;
    this.log = LoggerProvider.getOrCreate({ level, label });
  }

  public get oasPath(): (typeof OAS.paths)["/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/cancel"] {
    return OAS.paths[
      "/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/cancel"
    ];
  }

  public async registerExpress(
    expressApp: Express,
  ): Promise<IWebServiceEndpoint> {
    await registerWebServiceEndpoint(expressApp, this);
    return this;
  }

  getVerbLowerCase(): string {
    return this.oasPath.post["x-hyperledger-cacti"].http.verbLowerCase;
  }

  getPath(): string {
    return this.oasPath.post["x-hyperledger-cacti"].http.path;
  }

  public getExpressRequestHandler(): IExpressRequestHandler {
    return this.handleRequest.bind(this);
  }

  public getOperationId(): string {
    return this.oasPath.post.operationId;
  }

  getAuthorizationOptionsProvider(): IAsyncProvider<IEndpointAuthzOptions> {
    return {
      get: async () => ({
        isProtected: true,
        requiredRoles: [],
      }),
    };
  }

  public async handleRequest(req: Request, res: Response): Promise<void> {
    const fnTag = `${this.className}#handleRequest()`;
    const reqTag = `${this.getVerbLowerCase()} - ${this.getPath()}`;
    const reqBody = req.body as CancelRequest | undefined;
    try {
      if (
        !reqBody ||
        typeof reqBody.sessionID !== "string" ||
        reqBody.sessionID.trim() === ""
      ) {
        throw createHttpError(400, "sessionID is required");
      }
      const result = await this.options.dispatcher.Cancel(reqBody);
      res.json(result);
    } catch (ex) {
      const satpType =
        ex instanceof SATPInternalError
          ? `: ${getEnumKeyByValue(SATPErrorType, ex.getSATPErrorType())}`
          : "";
      const errorMsg = `${reqTag} ${fnTag} Failed to cancel session${satpType}`;
      handleRestEndpointException({ errorMsg, log: this.log, error: ex, res });
    }
  }
}
