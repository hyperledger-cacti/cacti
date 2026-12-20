/**
 * Ends a `watchBlocksV1()` stream whose socket disconnected. The socket does
 * not reconnect by itself; subscribe again with `lastSeenOffset` to resume
 * without gaps or repeats.
 */
export class WatchBlocksV1DisconnectedError extends Error {
  public override readonly name = "WatchBlocksV1DisconnectedError";

  public constructor(
    /** The socket.io disconnect reason, such as `transport close`. */
    public readonly reason: string,
    /**
     * The offset to resume from: the last transaction received, or else the
     * `lastSeenOffset` the stream started from. Undefined when the stream
     * started at the ledger end and received nothing.
     */
    public readonly lastSeenOffset: number | undefined,
  ) {
    super(
      lastSeenOffset === undefined
        ? `WatchBlocksV1 socket disconnected (${reason}).`
        : `WatchBlocksV1 socket disconnected (${reason}); resume from lastSeenOffset ${lastSeenOffset}.`,
    );
  }
}
