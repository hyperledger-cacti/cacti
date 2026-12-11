import { Observable, ReplaySubject } from "rxjs";
import { io } from "socket.io-client-fixed-types";

import { Checks, LogLevelDesc } from "@hyperledger-cacti/cactus-common";
import {
  Constants,
  ISocketApiClient,
} from "@hyperledger-cacti/cactus-core-api";

import {
  DefaultApi,
  WatchBlocksV1,
  WatchBlocksV1Error,
  WatchBlocksV1Options,
  WatchBlocksV1Progress,
} from "../generated/openapi/typescript-axios";
import { Configuration } from "../generated/openapi/typescript-axios/configuration";

export class CantonApiClientOptions extends Configuration {
  readonly logLevel?: LogLevelDesc;
  /** socket.io host; defaults to `basePath`. */
  readonly wsApiHost?: string;
  /** socket.io path; defaults to the API server's path. */
  readonly wsApiPath?: string;
}

export class CantonApiClient
  extends DefaultApi
  implements ISocketApiClient<WatchBlocksV1Progress>
{
  public static readonly CLASS_NAME = "CantonApiClient";

  public constructor(public readonly options: CantonApiClientOptions) {
    super(options);
    Checks.truthy(options, `${CantonApiClient.CLASS_NAME} options`);
  }

  /**
   * Streams the requested parties' transactions. The observable errors with
   * a `WatchBlocksV1Error` when the connector ends the subscription, and
   * with an `Error` when the socket cannot connect or disconnects. The
   * socket does not reconnect by itself: to resume, subscribe again with the
   * offset of the last transaction received as `lastSeenOffset`. Every
   * subscriber of the returned observable shares one socket, which closes
   * when the last of them unsubscribes. The configured `accessToken` is sent
   * as the socket's bearer token.
   */
  public watchBlocksV1(
    options: WatchBlocksV1Options,
  ): Observable<WatchBlocksV1Progress> {
    const host = this.options.wsApiHost ?? this.options.basePath ?? "";
    Checks.nonBlankString(host, `${CantonApiClient.CLASS_NAME} wsApiHost`);
    const accessToken = this.options.accessToken;
    const socket = io(host, {
      path: this.options.wsApiPath ?? Constants.SocketIoConnectionPathV1,
      autoConnect: false,
      // A reconnect would resend `options` and so skip or repeat
      // transactions; callers resume from their last offset instead.
      reconnection: false,
      auth: (callback) => {
        const token =
          typeof accessToken === "function" ? accessToken() : accessToken;
        void Promise.resolve(token).then(
          (value) => callback(value ? { token: `Bearer ${value}` } : {}),
          () => callback({}),
        );
      },
    });
    const subject = new ReplaySubject<WatchBlocksV1Progress>(0);
    let lastOffset: number | undefined;
    let closed = false;
    const close = (): void => {
      if (closed) {
        return;
      }
      closed = true;
      if (socket.connected) {
        socket.emit(WatchBlocksV1.Unsubscribe);
      }
      socket.close();
      subject.complete();
    };
    const fail = (error: unknown): void => {
      subject.error(error);
      close();
    };

    socket.on(WatchBlocksV1.Next, (progress: WatchBlocksV1Progress) => {
      lastOffset = progress.offset;
      subject.next(progress);
    });
    socket.on(WatchBlocksV1.Error, (error: WatchBlocksV1Error) => fail(error));
    socket.on("connect_error", (error: Error) => fail(error));
    socket.on("disconnect", (reason: string) => {
      if (closed) {
        return;
      }
      const resume =
        lastOffset === undefined
          ? "subscribe again to resume"
          : `subscribe again with lastSeenOffset ${lastOffset} to resume`;
      fail(
        new Error(`WatchBlocksV1 socket disconnected (${reason}); ${resume}.`),
      );
    });
    socket.on("connect", () => socket.emit(WatchBlocksV1.Subscribe, options));
    socket.connect();

    let subscribers = 0;
    return new Observable<WatchBlocksV1Progress>((subscriber) => {
      subscribers += 1;
      const subscription = subject.subscribe(subscriber);
      return () => {
        subscription.unsubscribe();
        subscribers -= 1;
        if (subscribers === 0) {
          close();
        }
      };
    });
  }
}
