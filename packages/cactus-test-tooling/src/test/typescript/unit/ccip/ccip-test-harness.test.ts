import {
  CcipTestHarness,
  CCIP_CHAIN_SELECTORS,
  CCIP_DEFAULT_ROUTER_ADDRESS,
  CCIP_DEFAULT_LINK_TOKEN_ADDRESS,
  CCIP_DEFAULT_BNM_TOKEN_ADDRESS,
  CCIP_DEFAULT_LNM_TOKEN_ADDRESS,
} from "../../../../main/typescript/ccip/ccip-test-harness";
import {
  NATIVE_FEE_TOKEN_ADDRESS,
  TEST_CUSTOM_LINK_ADDRESS,
  TEST_CUSTOM_ROUTER_ADDRESS,
  TEST_RECEIVER_ADDRESS,
} from "./constants";

describe("CcipTestHarness Unit Tests", () => {
  let harness: CcipTestHarness;

  afterEach(async () => {
    if (harness) {
      await harness.destroy();
    }
  });

  describe("Constructor & Configuration", () => {
    it("instantiates with default options and bidirectional lanes", async () => {
      harness = new CcipTestHarness();
      expect(harness).toBeDefined();
      expect(harness.isRunning()).toBe(false);

      await harness.start();
      expect(harness.isRunning()).toBe(true);

      const info = await harness.getConnectionInfo();
      expect(info.routerAddress).toBe(CCIP_DEFAULT_ROUTER_ADDRESS);
      expect(info.linkTokenAddress).toBe(CCIP_DEFAULT_LINK_TOKEN_ADDRESS);
      expect(info.ccipBnmTokenAddress).toBe(CCIP_DEFAULT_BNM_TOKEN_ADDRESS);
      expect(info.ccipLnmTokenAddress).toBe(CCIP_DEFAULT_LNM_TOKEN_ADDRESS);
      expect(info.sourceChainSelector).toBe(
        CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_A,
      );
      expect(info.destinationChainSelector).toBe(
        CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
      );
      expect(info.supportedLanes).toHaveLength(2);
      expect(info.autoRelay).toBe(true);
    });

    it("accepts custom chain selectors and custom lane configurations", async () => {
      harness = new CcipTestHarness({
        sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        destinationChainSelector: CCIP_CHAIN_SELECTORS.ARBITRUM_SEPOLIA,
        routerAddress: "0x1234567890123456789012345678901234567890",
        autoRelay: false,
        logLevel: "SILENT",
      });

      await harness.start();
      const info = await harness.getConnectionInfo();
      expect(info.sourceChainSelector).toBe(
        CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
      );
      expect(info.destinationChainSelector).toBe(
        CCIP_CHAIN_SELECTORS.ARBITRUM_SEPOLIA,
      );
      expect(info.routerAddress).toBe(
        "0x1234567890123456789012345678901234567890",
      );
      expect(info.autoRelay).toBe(false);
    });

    it("throws when querying connection info while harness is not running", async () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      await expect(harness.getConnectionInfo()).rejects.toThrow(
        /Harness is not running/,
      );
    });
  });

  describe("Lifecycle (start, stop, destroy)", () => {
    it("manages running state across lifecycle transitions", async () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      expect(harness.isRunning()).toBe(false);

      const container = await harness.start();
      expect(container).toBeDefined();
      expect(harness.isRunning()).toBe(true);

      // Repeated start returns existing container
      const container2 = await harness.start();
      expect(container2).toBe(container);

      await harness.stop();
      expect(harness.isRunning()).toBe(false);

      await harness.destroy();
      expect(harness.isRunning()).toBe(false);
    });
  });

  describe("Lane Management", () => {
    it("allows registering and retrieving custom lanes", async () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      await harness.start();

      const customSource = CCIP_CHAIN_SELECTORS.BASE_SEPOLIA;
      const customDest = CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA;

      harness.registerLane({
        sourceChainSelector: customSource,
        destinationChainSelector: customDest,
        onRampAddress: "0xOnRamp1",
        offRampAddress: "0xOffRamp1",
        rateLimitCapacity: 500,
        rateLimitRate: 50,
      });

      const lane = harness.getLane(customSource, customDest);
      expect(lane).toBeDefined();
      expect(lane?.onRampAddress).toBe("0xOnRamp1");
      expect(lane?.rateLimitCapacity).toBe(500);

      // Non-existent lane returns undefined
      expect(harness.getLane("invalid-source", "invalid-dest")).toBeUndefined();
    });
  });

  describe("Fee Estimation", () => {
    it("calculates fee based on data payload bytes and token amounts", async () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      await harness.start();

      const smallMsgFee = harness.estimateFee(
        CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        {
          receiver: "0x1111111111111111111111111111111111111111",
          data: "0x12",
        },
      );

      const largeMsgFee = harness.estimateFee(
        CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        {
          receiver: "0x1111111111111111111111111111111111111111",
          data: "0x" + "aa".repeat(100),
          tokenAmounts: [
            {
              token: CCIP_DEFAULT_BNM_TOKEN_ADDRESS,
              amount: "1000000000000000000",
            },
          ],
        },
      );

      expect(BigInt(largeMsgFee)).toBeGreaterThan(BigInt(smallMsgFee));
    });
  });

  describe("Message Dispatching & Round-Trip Verification", () => {
    it("dispatches message with autoRelay: true and verifies round-trip", async () => {
      harness = new CcipTestHarness({
        autoRelay: true,
        logLevel: "SILENT",
      });
      await harness.start();

      const receiver = "0x2222222222222222222222222222222222222222";
      const payload = "0xdeadbeefc0ffee";

      const sent = await harness.sendMessage({
        destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        message: {
          receiver,
          data: payload,
          tokenAmounts: [
            {
              token: CCIP_DEFAULT_BNM_TOKEN_ADDRESS,
              amount: "500000000000000000",
            },
          ],
        },
      });

      expect(sent.messageId).toMatch(/^0x[a-f0-9]{64}$/);
      expect(sent.status).toBe("DELIVERED");
      expect(sent.sequenceNumber).toBe(1);

      // Verify delivered messages list
      const deliveredList = harness.getDeliveredMessages();
      expect(deliveredList).toHaveLength(1);
      expect(deliveredList[0].messageId).toBe(sent.messageId);
      expect(deliveredList[0].receiver).toBe(receiver);
      expect(deliveredList[0].data).toBe(payload);
      expect(deliveredList[0].success).toBe(true);

      // Verify round-trip helper
      expect(harness.verifyRoundTrip(sent.messageId)).toBe(true);
      expect(harness.verifyRoundTrip(`0x${"de".repeat(32)}`)).toBe(false);
    });

    it("queues messages with autoRelay: false and supports relayNextMessage and relayAllMessages", async () => {
      harness = new CcipTestHarness({
        autoRelay: false,
        logLevel: "SILENT",
      });
      await harness.start();

      const sent1 = await harness.sendMessage({
        destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        message: {
          receiver: "0x3333333333333333333333333333333333333333",
          data: "0x01",
        },
      });

      const sent2 = await harness.sendMessage({
        destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        message: {
          receiver: "0x4444444444444444444444444444444444444444",
          data: "0x02",
        },
      });

      expect(sent1.status).toBe("IN_FLIGHT");
      expect(sent2.status).toBe("IN_FLIGHT");
      expect(harness.getPendingMessages()).toHaveLength(2);
      expect(harness.getDeliveredMessages()).toHaveLength(0);
      expect(harness.verifyRoundTrip(sent1.messageId)).toBe(false);

      // Relay first message
      const relayed1 = await harness.relayNextMessage();
      expect(relayed1).toBeDefined();
      expect(relayed1?.messageId).toBe(sent1.messageId);
      expect(harness.getPendingMessages()).toHaveLength(1);
      expect(harness.verifyRoundTrip(sent1.messageId)).toBe(true);
      expect(harness.verifyRoundTrip(sent2.messageId)).toBe(false);

      // Relay remaining messages
      const relayedRemaining = await harness.relayAllMessages();
      expect(relayedRemaining).toHaveLength(1);
      expect(relayedRemaining[0].messageId).toBe(sent2.messageId);
      expect(harness.getPendingMessages()).toHaveLength(0);
      expect(harness.verifyRoundTrip(sent2.messageId)).toBe(true);
    });

    it("fails when sending to an unsupported destination chain selector", async () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      await harness.start();

      await expect(
        harness.sendMessage({
          destinationChainSelector: "9999999999999999999",
          message: {
            receiver: "0x5555555555555555555555555555555555555555",
            data: "0x",
          },
        }),
      ).rejects.toThrow(/Unsupported cross-chain lane/);
    });

    it("fails when sending a message while harness is not started", async () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      await expect(
        harness.sendMessage({
          destinationChainSelector:
            CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
          message: {
            receiver: "0x5555555555555555555555555555555555555555",
            data: "0x",
          },
        }),
      ).rejects.toThrow(/harness is not running/);
    });
  });

  describe("Review Fixes: Lifecycle, Endpoints, Rate Limiting & Fees", () => {
    it("reflects stop() state in synthetic container inspect() and blocks relay while stopped", async () => {
      harness = new CcipTestHarness({ autoRelay: false, logLevel: "SILENT" });
      const container = await harness.start();
      const runningInspect = await container.inspect();
      expect(runningInspect.State.Running).toBe(true);
      expect(runningInspect.State.Status).toBe("running");

      await harness.sendMessage({
        destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        message: { receiver: TEST_RECEIVER_ADDRESS, data: "0x01" },
      });

      await harness.stop();
      const stoppedInspect = await container.inspect();
      expect(stoppedInspect.State.Running).toBe(false);
      expect(stoppedInspect.State.Status).toBe("exited");

      await expect(harness.relayNextMessage()).rejects.toThrow(
        /harness is not running/,
      );
      await expect(harness.relayAllMessages()).rejects.toThrow(
        /harness is not running/,
      );
    });

    it("updates sentMessages status to DELIVERED upon relayNextMessage()", async () => {
      harness = new CcipTestHarness({ autoRelay: false, logLevel: "SILENT" });
      await harness.start();

      const sent = await harness.sendMessage({
        destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        message: { receiver: TEST_RECEIVER_ADDRESS, data: "0x01" },
      });
      expect(sent.status).toBe("IN_FLIGHT");

      await harness.relayNextMessage();
      const sentList = harness.getSentMessages();
      expect(sentList).toHaveLength(1);
      expect(sentList[0].status).toBe("DELIVERED");
    });

    it("clears all owned state on destroy()", async () => {
      harness = new CcipTestHarness({ autoRelay: false, logLevel: "SILENT" });
      await harness.start();
      await harness.sendMessage({
        destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        message: { receiver: TEST_RECEIVER_ADDRESS, data: "0x01" },
      });

      await harness.destroy();
      expect(harness.isRunning()).toBe(false);
      expect(harness.getPendingMessages()).toHaveLength(0);
      expect(harness.getSentMessages()).toHaveLength(0);
      expect(harness.getDeliveredMessages()).toHaveLength(0);
      expect(
        harness.getLane(
          CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_A,
          CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        ),
      ).toBeUndefined();
    });

    it("exposes lane-specific endpoints and enforces lane rate limits", async () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      harness.registerLane({
        sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
        routerAddress: TEST_CUSTOM_ROUTER_ADDRESS,
        linkTokenAddress: TEST_CUSTOM_LINK_ADDRESS,
        rateLimitCapacity: 2,
        rateLimitRate: 0,
      });
      await harness.start();

      const laneInfo = await harness.getConnectionInfo(
        CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
      );
      expect(laneInfo.routerAddress).toBe(TEST_CUSTOM_ROUTER_ADDRESS);
      expect(laneInfo.linkTokenAddress).toBe(TEST_CUSTOM_LINK_ADDRESS);

      const first = await harness.sendMessage({
        sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
        message: { receiver: TEST_RECEIVER_ADDRESS, data: "0x01" },
      });
      expect(first.feeToken).toBe(TEST_CUSTOM_LINK_ADDRESS);

      await harness.sendMessage({
        sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
        message: { receiver: TEST_RECEIVER_ADDRESS, data: "0x02" },
      });

      await expect(
        harness.sendMessage({
          sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
          destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
          message: { receiver: TEST_RECEIVER_ADDRESS, data: "0x03" },
        }),
      ).rejects.toThrow(/Rate limit exceeded/);
      expect(harness.getSentMessages()).toHaveLength(2);
    });

    it("factors feeToken into estimateFee()", () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      const msg = { receiver: TEST_RECEIVER_ADDRESS, data: "0x1234" };
      const linkFee = BigInt(
        harness.estimateFee(
          CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
          msg,
          CCIP_DEFAULT_LINK_TOKEN_ADDRESS,
        ),
      );
      const nativeFee = BigInt(
        harness.estimateFee(
          CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
          msg,
          NATIVE_FEE_TOKEN_ADDRESS,
        ),
      );
      expect(nativeFee).toBeGreaterThan(linkFee);
    });

    it("rejects non-finite or negative lane rate-limit configuration while allowing zero", () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      for (const badValue of [Number.NaN, Number.POSITIVE_INFINITY, -1]) {
        expect(() =>
          harness.registerLane({
            sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
            destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
            rateLimitCapacity: badValue,
          }),
        ).toThrow(/rateLimitCapacity/);
        expect(() =>
          harness.registerLane({
            sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
            destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
            rateLimitRate: badValue,
          }),
        ).toThrow(/rateLimitRate/);
      }

      harness.registerLane({
        sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
        rateLimitCapacity: 0,
        rateLimitRate: 0,
      });
      const lane = harness.getLane(
        CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
      );
      expect(lane?.rateLimitCapacity).toBe(0);
      expect(lane?.rateLimitRate).toBe(0);
    });

    it("does not consume rate limit or advance sequence when fee estimation fails", async () => {
      harness = new CcipTestHarness({ logLevel: "SILENT" });
      harness.registerLane({
        sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
        rateLimitCapacity: 1,
        rateLimitRate: 0,
      });
      await harness.start();

      await expect(
        harness.sendMessage({
          sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
          destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
          message: { receiver: TEST_RECEIVER_ADDRESS, data: "0x1" },
        }),
      ).rejects.toThrow();

      const valid = await harness.sendMessage({
        sourceChainSelector: CCIP_CHAIN_SELECTORS.ETHEREUM_SEPOLIA,
        destinationChainSelector: CCIP_CHAIN_SELECTORS.OPTIMISM_SEPOLIA,
        message: { receiver: TEST_RECEIVER_ADDRESS, data: "0x01" },
      });
      expect(valid.sequenceNumber).toBe(1);
    });

    it("snapshots tokenAmounts so later caller mutations do not alter recorded history", async () => {
      harness = new CcipTestHarness({ autoRelay: true, logLevel: "SILENT" });
      await harness.start();

      const tokenEntry = {
        token: CCIP_DEFAULT_LINK_TOKEN_ADDRESS,
        amount: "100",
      };
      const tokenAmounts = [tokenEntry];

      await harness.sendMessage({
        destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
        message: {
          receiver: TEST_RECEIVER_ADDRESS,
          data: "0x01",
          tokenAmounts,
        },
      });

      tokenEntry.amount = "999";
      tokenAmounts.push({
        token: CCIP_DEFAULT_LINK_TOKEN_ADDRESS,
        amount: "500",
      });

      const sent = harness.getSentMessages();
      const delivered = harness.getDeliveredMessages();
      expect(sent[0].tokenAmounts).toEqual([
        { token: CCIP_DEFAULT_LINK_TOKEN_ADDRESS, amount: "100" },
      ]);
      expect(delivered[0].tokenAmounts).toEqual([
        { token: CCIP_DEFAULT_LINK_TOKEN_ADDRESS, amount: "100" },
      ]);
    });
  });
});
