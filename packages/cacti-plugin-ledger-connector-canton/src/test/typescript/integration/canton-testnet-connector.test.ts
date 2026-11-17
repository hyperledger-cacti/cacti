import { randomUUID } from "crypto";
import { readFileSync } from "fs";
import path from "path";

import { LoggerProvider } from "@hyperledger-cacti/cactus-common";
import { PluginRegistry } from "@hyperledger-cacti/cactus-core";

import {
  DEFAULT_MAX_ACTIVE_CONTRACT_LIMIT,
  PluginLedgerConnectorCanton,
} from "../../../main/typescript/public-api";
import { ASSET_PACKAGE_ID } from "../canton-test-utilities";

// Public-network tests require operator-managed access. Ordinary CI must not
// contact a remote ledger or consume synchronizer traffic accidentally.
const testNet =
  process.env.CANTON_TESTNET_ENABLED === "true" ? describe : describe.skip;
// Deployment and writes additionally need participant_admin, CanActAs, and
// synchronizer traffic, so they are enabled separately.
const testNetWrites =
  process.env.CANTON_TESTNET_ENABLED === "true" &&
  process.env.CANTON_TESTNET_WRITES_ENABLED === "true"
    ? test
    : test.skip;

interface IAssetLookup {
  readonly contractId?: string;
  /** The lookup returned a full page without the asset. */
  readonly truncated: boolean;
}

const CLEANUP_LOOKUP_ATTEMPTS = 3;
const CLEANUP_LOOKUP_DELAY_MS = 2_000;
const log = LoggerProvider.getOrCreate({
  label: "canton-testnet-connector.test",
  level: "INFO",
});

const ASSET_DAR = readFileSync(
  path.join(__dirname, "../../daml/asset/cacti-canton-test-asset.dar"),
);

testNet(
  "Canton connector with an operator-provided TestNet participant",
  () => {
    let connector: PluginLedgerConnectorCanton | undefined;
    let partyId: string;
    let templateId: string;

    beforeAll(async () => {
      const required = (name: string): string => {
        const value = process.env[name];
        if (!value?.trim()) {
          throw new Error(`${name} is required for the opt-in TestNet suite`);
        }
        return value;
      };
      partyId = required("CANTON_TESTNET_PARTY_ID");
      templateId = required("CANTON_TESTNET_TEMPLATE_ID");
      connector = new PluginLedgerConnectorCanton({
        instanceId: `canton-testnet-${randomUUID()}`,
        pluginRegistry: new PluginRegistry(),
        ledgerClientUrl: required("CANTON_TESTNET_LEDGER_API_URL"),
        auth: {
          method: "static",
          token: required("CANTON_TESTNET_LEDGER_API_TOKEN"),
        },
        allowedPartyIds: [partyId],
        operationTimeoutMs: 60_000,
        logLevel: "ERROR",
      });
      await connector.onPluginInit();
    }, 120_000);

    afterAll(async () => {
      await connector?.shutdown();
    }, 120_000);

    /**
     * Best-effort cleanup for the write test. It never masks the test's own
     * failure; a cleanup failure is logged with what an operator needs to
     * burn the asset by hand. The log uses fixed reasons only: an SDK error
     * message may carry request details such as credentials.
     */
    async function burnAsset(
      templateId: string,
      symbol: string,
      knownContractId: string | undefined,
      findAsset: () => Promise<IAssetLookup>,
    ): Promise<void> {
      let contractId = knownContractId;
      let lookupTruncated = false;
      let reason = "the asset lookup failed";
      try {
        for (
          let attempt = 0;
          contractId === undefined && attempt < CLEANUP_LOOKUP_ATTEMPTS;
          attempt++
        ) {
          if (attempt > 0) {
            await new Promise((resolve) =>
              setTimeout(resolve, CLEANUP_LOOKUP_DELAY_MS),
            );
          }
          const lookup = await findAsset();
          contractId = lookup.contractId;
          lookupTruncated = lookup.truncated;
        }
        if (contractId === undefined) {
          // The create may not have committed, or the asset may be beyond a
          // truncated lookup; either way the operator needs the symbol.
          reason = lookupTruncated
            ? "the active-contract lookup was truncated"
            : "the asset was not found";
          throw new Error(reason);
        }
        reason = "the Burn command failed";
        await connector!.transact({
          partyId,
          commandId: `testnet-burn-asset-${randomUUID()}`,
          commands: [
            {
              ExerciseCommand: {
                templateId,
                contractId,
                choice: "Burn",
                choiceArgument: {},
              },
            },
          ],
        });
      } catch {
        log.error(
          `Could not burn TestNet Asset ${symbol} (contract ID: ${
            contractId ?? "unknown"
          }) owned by ${partyId}: ${reason}. Check whether it exists and burn it manually.`,
        );
      }
    }

    test("listParties discovers the configured hosted party without mocks", async () => {
      const result = await connector!.listParties();
      expect(result.parties).toContain(partyId);
    }, 120_000);

    test("getActiveContracts reads the operator-selected TestNet template", async () => {
      const result = await connector!.getActiveContracts({
        parties: [partyId],
        templateIds: [templateId],
        limit: 1,
      });
      expect(result.activeAtOffset).toBeGreaterThanOrEqual(0);
      expect(result.contracts.length).toBeLessThanOrEqual(1);
      // Empty ACS is valid; this smoke test verifies authenticated connectivity.
    }, 120_000);

    testNetWrites(
      "deploys the test Asset DAR, creates an Asset, reads it, and burns it",
      async () => {
        const { packageId } = await connector!.deployContract({
          darBase64: ASSET_DAR.toString("base64"),
          packageId: ASSET_PACKAGE_ID,
        });
        const templateId = `${packageId}:Asset:Asset`;
        const symbol = `CACTI-${randomUUID()}`;
        // ACS filters take the package name, not the package ID. The
        // lookup reads up to the connector's maximum page; a full page that
        // lacks the asset is inconclusive rather than proof of absence.
        const findAsset = async (): Promise<IAssetLookup> => {
          const { contracts, limitReached } =
            await connector!.getActiveContracts({
              parties: [partyId],
              templateIds: ["#cacti-canton-test-asset:Asset:Asset"],
              limit: DEFAULT_MAX_ACTIVE_CONTRACT_LIMIT,
            });
          const contractId = contracts.find(
            (contract) => contract.createArgument?.symbol === symbol,
          )?.contractId;
          return {
            contractId,
            truncated: contractId === undefined && limitReached === true,
          };
        };
        let contractId: string | undefined;
        try {
          await connector!.transact({
            partyId,
            commandId: `testnet-create-asset-${randomUUID()}`,
            commands: [
              {
                CreateCommand: {
                  templateId,
                  createArguments: {
                    issuer: partyId,
                    owner: partyId,
                    symbol,
                    amount: "1.0",
                    locked: false,
                  },
                },
              },
            ],
          });
          const lookup = await findAsset();
          contractId = lookup.contractId;
          if (lookup.truncated) {
            throw new Error(
              `The party has more than ${DEFAULT_MAX_ACTIVE_CONTRACT_LIMIT} Assets, so the new one could not be read back. Burn old test Assets first.`,
            );
          }
          expect(contractId).toBeDefined();
        } finally {
          // Burn the asset even when the read-back fails, so repeated runs
          // leave no contracts behind. The create may have committed even if
          // transact() failed, so look the asset up again when needed.
          await burnAsset(templateId, symbol, contractId, findAsset);
        }
        // Reached only when the test itself passed, so this check cannot hide
        // an earlier failure. An inconclusive lookup fails the test too.
        const afterCleanup = await findAsset();
        expect(afterCleanup.truncated).toBe(false);
        expect(afterCleanup.contractId).toBeUndefined();
      },
      300_000,
    );
  },
);
