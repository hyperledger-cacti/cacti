import { LoggerProvider, LogLevelDesc } from "@hyperledger-cacti/cactus-common";
import { GetStatusError } from "../../core/errors/satp-errors";
import {
  checkAbortEffectiveness,
  getLastReceivedMessageType,
} from "../../core/stage-services/protocol-message-service";
import {
  CancelRequest,
  CancelResponse,
} from "../../generated/gateway-client/typescript-axios/api";
import { MessageType } from "../../generated/proto/cacti/satp/v13/common/message_pb";
import {
  State,
  type SessionData,
} from "../../generated/proto/cacti/satp/v13/session/session_pb";
import { SATPManager } from "../../services/gateway/satp-manager";
import { getStatusService } from "../admin/get-status-handler-service";

const TERMINAL_SESSION_STATES = new Set<State>([
  State.COMPLETED,
  State.REJECTED,
  State.CONDITIONAL_REJECTED,
  State.ERROR,
]);

export async function executeCancel(
  logLevel: LogLevelDesc,
  req: CancelRequest,
  manager: SATPManager,
): Promise<CancelResponse> {
  const fnTag = "executeCancel()";
  const logger = LoggerProvider.getOrCreate({
    label: fnTag,
    level: logLevel,
  });

  if (!manager) {
    throw new Error(`${fnTag}, SATPManager is not defined`);
  }

  const sessionId =
    typeof req?.sessionID === "string" ? req.sessionID.trim() : "";
  if (!sessionId) {
    throw new Error(`${fnTag}, sessionID is required`);
  }

  logger.info(`${fnTag}, cancelling sessionID=${sessionId}`);

  const session = manager.getSession(sessionId);
  if (!session) {
    throw new GetStatusError(sessionId, " Session not found.");
  }

  const currentState = session.getSessionState();
  let cancelSuccessful = false;
  if (!TERMINAL_SESSION_STATES.has(currentState)) {
    if (typeof manager.cancelSession === "function") {
      cancelSuccessful = await manager.cancelSession(sessionId);
    } else {
      const roles: SessionData[] = [];
      if (session.hasClientSessionData()) {
        roles.push(session.getClientSessionData());
      }
      if (session.hasServerSessionData()) {
        roles.push(session.getServerSessionData());
      }
      const canAbort =
        roles.length > 0 &&
        roles.every(
          (data) =>
            !TERMINAL_SESSION_STATES.has(data.state) &&
            checkAbortEffectiveness(
              getLastReceivedMessageType(data) ?? MessageType.UNSPECIFIED,
            ).effective,
        );
      if (canAbort) {
        for (const data of roles) {
          data.state = State.REJECTED;
        }
        cancelSuccessful = true;
      }
    }
  }

  const statusResponse = await getStatusService(
    logLevel,
    { sessionID: sessionId },
    manager,
  );

  return {
    statusResponse,
    cancelSuccessful,
  };
}
