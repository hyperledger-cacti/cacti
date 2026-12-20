import type { CantonCommand } from "../generated/openapi/typescript-axios";

/** OAuth client credentials used by the Wallet SDK token providers. */
export interface ICantonClientCredentials {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly scope: string | undefined;
  readonly audience: string | undefined;
}

/**
 * Ledger API authentication, mirroring the Wallet SDK's TokenProviderConfig.
 * It is declared here so that this package's type declarations do not depend
 * on importing ESM-only types from the SDK.
 */
export type CantonAuthConfig =
  | { readonly method: "static"; readonly token: string }
  | {
      readonly method: "self_signed";
      readonly issuer: string;
      readonly credentials: ICantonClientCredentials;
      readonly keyId?: string;
    }
  | {
      readonly method: "client_credentials";
      readonly configUrl: string;
      readonly credentials: ICantonClientCredentials;
      /** Additional trusted origins for providers whose token endpoint is
       * hosted separately from the discovery document. */
      readonly allowedTokenEndpointOrigins?: readonly string[];
    };

export interface ICantonSubmitRequest {
  actAs: string[];
  commands: CantonCommand[];
  commandId: string;
  readAs?: string[];
  synchronizerId?: string;
}

export interface ICantonActiveContractsRequest {
  parties: string[];
  filterByParty: true;
  templateIds?: string[];
  interfaceIds?: string[];
  offset: number;
  limit: number;
}

/** A Canton created event, as returned by the JSON Ledger API. */
export interface ICantonCreatedEvent {
  readonly contractId: string;
  readonly templateId: string;
  readonly createArgument: unknown;
  readonly witnessParties: readonly string[];
  readonly signatories: readonly string[];
  readonly observers?: readonly string[];
  readonly createdAt: string;
  readonly interfaceViews?: ReadonlyArray<{
    readonly interfaceId: string;
    readonly viewStatus: { readonly code: number; readonly message: string };
    readonly viewValue?: unknown;
  }>;
}

/** One entry of a JSON Ledger API active-contract response. */
export interface ICantonActiveContractEntry {
  readonly contractEntry?: {
    readonly JsActiveContract?: {
      readonly createdEvent: ICantonCreatedEvent;
      readonly synchronizerId: string;
    };
  };
}

/** A bounded section of the ledger's update stream (`POST /v2/updates`). */
export interface ICantonUpdatesRequest {
  readonly parties: readonly string[];
  readonly templateIds?: readonly string[];
  readonly interfaceIds?: readonly string[];
  readonly beginExclusive: number;
  readonly endInclusive: number;
  readonly limit: number;
}

/** A Canton archived event, as returned by the JSON Ledger API. */
export interface ICantonArchivedEvent {
  readonly contractId: string;
  readonly templateId: string;
  readonly witnessParties: readonly string[];
}

/** A transaction in the ACS-delta shape: only created and archived events. */
export interface ICantonTransaction {
  readonly offset: number;
  readonly updateId: string;
  readonly commandId?: string;
  readonly workflowId?: string;
  readonly effectiveAt: string;
  readonly synchronizerId: string;
  readonly events: ReadonlyArray<{
    readonly CreatedEvent?: ICantonCreatedEvent;
    readonly ArchivedEvent?: ICantonArchivedEvent;
  }>;
}

/**
 * One entry of a JSON Ledger API update response. Besides transactions, the
 * ledger returns offset checkpoints, reassignments and topology transactions,
 * which only advance the offset for this connector.
 */
export interface ICantonUpdateEntry {
  readonly update?: {
    readonly Transaction?: { readonly value: ICantonTransaction };
    readonly OffsetCheckpoint?: { readonly value: { readonly offset: number } };
    readonly Reassignment?: { readonly value: { readonly offset: number } };
    readonly TopologyTransaction?: {
      readonly value: { readonly offset: number };
    };
  };
}

export interface ICantonWalletSdk {
  /** Releases factory-owned transport and authentication resources. */
  dispose?(): Promise<void>;
  /**
   * Update reads for WatchBlocksV1. Optional so that SDKs injected through
   * `walletSdkFactory` without it keep working; readUpdates() then fails with
   * HTTP 501.
   */
  readonly updates?: {
    /**
     * Reads one bounded page of the update stream through the connector's
     * ledger provider. The Wallet SDK has no HTTP update reader, and its
     * WebSocket reader uses its own credentials and error handling.
     */
    read(request: ICantonUpdatesRequest): Promise<ICantonUpdateEntry[]>;
  };
  readonly ledger: {
    ledgerEnd(): Promise<number>;
    /**
     * DAR uploads. Optional so that SDKs injected through `walletSdkFactory`
     * without deployment support keep working; deployContract() then fails
     * with HTTP 501.
     */
    readonly dar?: {
      /**
       * Uploads a DAR with `POST /v2/packages`. Unless `vetAllPackages` is
       * true, the SDK skips the upload when the participant already stores
       * `packageId`. It also treats a same-name-and-version conflict as
       * success, so callers must confirm vetting with `packages.isVetted()`.
       */
      upload(
        darBytes: Uint8Array,
        packageId: string,
        synchronizerId?: string,
        vetAllPackages?: boolean,
      ): Promise<void>;
    };
    readonly internal: {
      submit(request: ICantonSubmitRequest): Promise<{
        updateId: string;
        completionOffset: number;
      }>;
    };
    readonly acsReader: {
      /**
       * The uncached reader: one Ledger API active-contract request per call,
       * with `limit` forwarded to the ledger. The cached top-level reader is
       * deliberately not used. It keeps one snapshot per party/template pair
       * (fanning out requests and duplicating results), reuses snapshots
       * across different limits, and calls Set.prototype.union(), which
       * Node.js 20 does not provide.
       */
      readonly raw: {
        read(
          request: ICantonActiveContractsRequest,
        ): Promise<ICantonActiveContractEntry[]>;
      };
    };
  };
  /** Package vetting; optional for the same reason as `ledger.dar`. */
  readonly packages?: {
    /**
     * Whether this participant has vetted `packageId` now, on
     * `synchronizerId` when given and otherwise on any of its synchronizers.
     * The Wallet SDK has no vetting query.
     */
    isVetted(packageId: string, synchronizerId?: string): Promise<boolean>;
  };
  readonly party: {
    list(): Promise<string[]>;
  };
}

export interface ICantonWalletSdkFactoryCreateOptions {
  /** Cancels factory-owned OAuth work and prevents further ledger requests. */
  signal?: AbortSignal;
  auth: CantonAuthConfig;
  /** An absolute, already validated JSON Ledger API URL. */
  ledgerClientUrl: string;
  /** Allows HTTP only for explicitly enabled loopback development services. */
  allowInsecureLoopbackHttp?: boolean;
  /** Deadline shared by the complete OAuth discovery and token exchange. */
  oauthRequestTimeoutMs?: number;
}

export interface ICantonWalletSdkFactory {
  create(
    options: ICantonWalletSdkFactoryCreateOptions,
  ): Promise<ICantonWalletSdk>;
}

export type CantonSdkLogLevel = "debug" | "error" | "info" | "trace" | "warn";

/** The subset of the pino logger interface used by Canton SDK internals. */
export interface ICantonInternalLogger {
  trace(...args: unknown[]): void;
  debug(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
  fatal(...args: unknown[]): void;
  child(bindings: Record<string, unknown>): ICantonInternalLogger;
}

export interface ICantonAccessTokenProvider {
  getAccessToken(): Promise<string>;
  getAuthContext(): Promise<{ userId?: string }>;
}

export interface ICantonLedgerClient {
  getWithRetry(
    resource: string,
    retryOptions: undefined,
    params: Record<string, unknown>,
  ): Promise<unknown>;
  postWithRetry(
    resource: string,
    body: unknown,
    retryOptions: undefined,
    params: Record<string, unknown>,
    additionalOptions: Record<string, unknown>,
  ): Promise<unknown>;
  patchWithRetry(
    resource: string,
    body: unknown,
    retryOptions: undefined,
    params: Record<string, unknown>,
  ): Promise<unknown>;
}

export interface ICantonLedgerApiRequest {
  readonly method: string;
  readonly params?: {
    readonly requestMethod: string;
    readonly resource: string;
    readonly path?: unknown;
    readonly query?: unknown;
    readonly body?: unknown;
    readonly headers?: Record<string, string>;
  };
}

export interface ICantonWalletSdkModules {
  readonly SDK: {
    create(options: {
      ledgerProvider: unknown;
      logAdapter: unknown;
    }): Promise<unknown>;
  };
  readonly CustomLogAdapter: new (
    logFunction: (
      level: CantonSdkLogLevel,
      context: Record<string, unknown>,
      message?: string,
    ) => void,
  ) => unknown;
  readonly LedgerClient: new (options: {
    baseUrl: URL;
    logger: ICantonInternalLogger;
    accessTokenProvider: ICantonAccessTokenProvider;
  }) => ICantonLedgerClient;
  readonly AuthTokenProvider: new (
    config: CantonAuthConfig,
    logger: ICantonInternalLogger,
  ) => ICantonAccessTokenProvider;
}

export type CantonWalletSdkModuleLoader =
  () => Promise<ICantonWalletSdkModules>;
