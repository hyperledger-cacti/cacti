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

import OAS from "../../../json/oapi-api1-bundled.json";
import { IRequestOptions } from "../../core/types";
import { SATPInternalError } from "../../core/errors/satp-errors";
import { SATPErrorType } from "../../core/errors/satp-error-type";
import { getEnumKeyByValue } from "../../services/utils";
import type {
  GetRoutesRequestParams,
  RouteNetworkQueryParam,
} from "./get-routes-handler-service";

export class GetRoutesEndpointV1 implements IWebServiceEndpoint {
  public static readonly CLASS_NAME = "GetRoutesEndpointV1";

  private readonly log: Logger;

  public get className(): string {
    return GetRoutesEndpointV1.CLASS_NAME;
  }

  constructor(public readonly options: IRequestOptions) {
    const fnTag = `${this.className}#constructor()`;
    Checks.truthy(options, `${fnTag} arg options`);
    Checks.truthy(options.dispatcher, `${fnTag} arg options.dispatcher`);

    const level = this.options.logLevel || "INFO";
    const label = this.className;
    this.log = LoggerProvider.getOrCreate({ level, label });
  }

  public get oasPath(): (typeof OAS.paths)["/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/routes"] {
    return OAS.paths[
      "/api/v1/@hyperledger-cacti/cactus-plugin-satp-hermes/routes"
    ];
  }

  public async registerExpress(
    expressApp: Express,
  ): Promise<IWebServiceEndpoint> {
    await registerWebServiceEndpoint(expressApp, this);
    return this;
  }

  getVerbLowerCase(): string {
    return this.oasPath.get["x-hyperledger-cacti"].http.verbLowerCase;
  }

  getPath(): string {
    return this.oasPath.get["x-hyperledger-cacti"].http.path;
  }

  public getExpressRequestHandler(): IExpressRequestHandler {
    return this.handleRequest.bind(this);
  }

  public getOperationId(): string {
    return this.oasPath.get.operationId;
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
    const parseNetworkParam = (
      val: unknown,
    ): RouteNetworkQueryParam | undefined => {
      if (typeof val === "string") {
        return val;
      }
      if (val && typeof val === "object" && !Array.isArray(val)) {
        const obj = val as Record<string, unknown>;
        return {
          id: typeof obj.id === "string" ? obj.id : undefined,
          ledgerType:
            typeof obj.ledgerType === "string" ? obj.ledgerType : undefined,
        };
      }
      return undefined;
    };
    const asString = (val: unknown): string | undefined =>
      typeof val === "string" ? val : undefined;
    const parseDottedNetworkParam = (
      idVal: unknown,
      ledgerTypeVal: unknown,
    ): RouteNetworkQueryParam | undefined => {
      const id = asString(idVal);
      const ledgerType = asString(ledgerTypeVal);
      if (id !== undefined || ledgerType !== undefined) {
        return { id, ledgerType };
      }
      return undefined;
    };

    const query: GetRoutesRequestParams = {
      fromNetworkID:
        parseDottedNetworkParam(
          req.query["fromNetworkID.id"],
          req.query["fromNetworkID.ledgerType"],
        ) ?? parseNetworkParam(req.query.fromNetworkID),
      toDLTNetwork:
        parseDottedNetworkParam(
          req.query["toDLTNetwork.id"],
          req.query["toDLTNetwork.ledgerType"],
        ) ?? parseNetworkParam(req.query.toDLTNetwork),
      fromAmount: asString(req.query.fromAmount),
      fromToken: asString(req.query.fromToken),
      toToken: asString(req.query.toToken),
      fromAddress: asString(req.query.fromAddress),
      toAddress: asString(req.query.toAddress),
    };
    try {
      const result = await this.options.dispatcher.GetRoutes(query);
      res.json(result);
    } catch (ex) {
      const satpType =
        ex instanceof SATPInternalError
          ? `: ${getEnumKeyByValue(SATPErrorType, ex.getSATPErrorType())}`
          : "";
      const errorMsg = `${reqTag} ${fnTag} Failed to get routes${satpType}`;
      handleRestEndpointException({ errorMsg, log: this.log, error: ex, res });
    }
  }
}
