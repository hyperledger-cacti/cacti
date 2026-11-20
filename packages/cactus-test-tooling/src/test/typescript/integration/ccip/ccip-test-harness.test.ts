import {
  CcipTestHarness,
  CCIP_CHAIN_SELECTORS,
  ICcipTestHarnessConnectionInfo,
} from "../../../../main/typescript/public-api";
import {
  CCIP_TEST_TIMEOUT,
  TEST_MESSAGE_DATA,
  TEST_RECEIVER_ADDRESS,
  TEST_TOKEN_AMOUNT,
} from "../../ccip-test-utils";

describe("CcipTestHarness Integration", () => {
  const harness = new CcipTestHarness({
    sourceChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_A,
    destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
    autoRelay: true,
    logLevel: "INFO",
  });

  let connectionInfo: ICcipTestHarnessConnectionInfo;

  beforeAll(async () => {
    await harness.start();
    connectionInfo = await harness.getConnectionInfo();
  }, CCIP_TEST_TIMEOUT);

  afterAll(async () => {
    await harness.stop();
    await harness.destroy();
  }, CCIP_TEST_TIMEOUT);

  it("initializes active CCIP lanes and connection endpoints", () => {
    expect(connectionInfo.isRunning).toBe(true);
    expect(connectionInfo.routerAddress).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(connectionInfo.linkTokenAddress).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(connectionInfo.ccipBnmTokenAddress).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(connectionInfo.supportedLanes.length).toBeGreaterThanOrEqual(2);
  });

  it("executes a complete CCIP message round-trip across simulated lanes", async () => {
    const sent = await harness.sendMessage({
      destinationChainSelector: CCIP_CHAIN_SELECTORS.LOCAL_SIMULATED_CHAIN_B,
      message: {
        receiver: TEST_RECEIVER_ADDRESS,
        data: TEST_MESSAGE_DATA,
        tokenAmounts: [
          {
            token: connectionInfo.ccipBnmTokenAddress,
            amount: TEST_TOKEN_AMOUNT,
          },
        ],
      },
    });

    expect(sent.messageId).toBeDefined();
    expect(sent.status).toBe("DELIVERED");

    // Verify round-trip delivery
    const isVerified = harness.verifyRoundTrip(sent.messageId);
    expect(isVerified).toBe(true);

    const deliveredList = harness.getDeliveredMessages();
    const delivered = deliveredList.find((m) => m.messageId === sent.messageId);
    expect(delivered).toBeDefined();
    expect(delivered?.receiver).toBe(TEST_RECEIVER_ADDRESS);
    expect(delivered?.data).toBe(TEST_MESSAGE_DATA);
    expect(delivered?.tokenAmounts).toHaveLength(1);
    expect(delivered?.tokenAmounts[0].amount).toBe(TEST_TOKEN_AMOUNT);
  });
});
