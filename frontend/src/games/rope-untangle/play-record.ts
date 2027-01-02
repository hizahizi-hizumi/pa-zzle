import {
  createPlayRecordId,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createPlayRecordDefinition,
  createPlayRecordValueReader,
} from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import {
  createRopeUntangleResult,
  type RopeUntangleResult,
} from "@/games/rope-untangle/play/use-rope-untangle-play";
import {
  isCurrentRopeUntangleProblemIdentity,
  isRopeUntangleRecordedProblemIdentity,
  type RopeUntangleProblemIdentity,
  type RopeUntangleRecordedProblemIdentity,
} from "@/games/rope-untangle/problem/problem";
import type { RopeUntangleWorkload } from "@/games/rope-untangle/problem/problem-pool";
import {
  calculateRopeUntanglePlayScore,
  calculateRopeUntangleTimeDeltaMs,
  countRopeUntangleExtraMoves,
} from "@/games/rope-untangle/score";
import type { RopeUntangleSessionResult } from "@/games/rope-untangle/session/session";

const ROPE_UNTANGLE_GAME_ID = "rope-untangle";
const ROPE_UNTANGLE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type RopeUntanglePlayRecordPayload = {
  difficulty: RopeUntangleDifficulty;
  problemIdentity: RopeUntangleRecordedProblemIdentity;
  workload: RopeUntangleWorkload;
  performance: RopeUntangleSessionResult;
};

type RopeUntanglePlayRecord = PlayRecord & {
  gameId: typeof ROPE_UNTANGLE_GAME_ID;
  payloadVersion: typeof ROPE_UNTANGLE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: RopeUntanglePlayRecordPayload;
};

type CreateRopeUntanglePlayRecordInput = {
  difficulty: RopeUntangleDifficulty;
  problemIdentity: RopeUntangleProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: RopeUntangleSessionResult & { workload: RopeUntangleWorkload };
};

function isRopeUntangleWorkload(value: unknown): value is RopeUntangleWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.minimumMoveCount) &&
    isPositiveInteger(value.lookaheadMoveCount) &&
    isNonNegativeInteger(value.setAsideMoveCount)
  );
}

function isRopeUntanglePerformance(
  value: unknown,
): value is RopeUntangleSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isPositiveInteger(value.moveCount) &&
    isPositiveInteger(value.completionMoveCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount)
  );
}

export function isRopeUntanglePlayRecord(
  record: PlayRecord,
): record is RopeUntanglePlayRecord {
  if (
    record.gameId !== ROPE_UNTANGLE_GAME_ID ||
    record.payloadVersion !== ROPE_UNTANGLE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isRopeUntangleRecordedProblemIdentity(problemIdentity) &&
    isRopeUntangleWorkload(workload) &&
    isRopeUntanglePerformance(performance) &&
    workload.minimumMoveCount <= performance.completionMoveCount &&
    performance.completionMoveCount <= performance.moveCount
  );
}

export function createRopeUntanglePlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateRopeUntanglePlayRecordInput): RopeUntanglePlayRecord {
  return {
    id: createPlayRecordId([
      ROPE_UNTANGLE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: ROPE_UNTANGLE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: ROPE_UNTANGLE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: { ...result.workload },
      performance: {
        elapsedMs: result.elapsedMs,
        moveCount: result.moveCount,
        completionMoveCount: result.completionMoveCount,
        undoCount: result.undoCount,
        restartCount: result.restartCount,
      },
    },
  };
}

export type RopeUntangleRecordedResult = {
  difficulty: RopeUntangleDifficulty;
  problemIdentity: RopeUntangleProblemIdentity;
  result: RopeUntangleResult;
};

export function restoreRopeUntangleRecordedResult(
  record: PlayRecord,
): RopeUntangleRecordedResult | null {
  if (
    !isRopeUntanglePlayRecord(record) ||
    !isCurrentRopeUntangleProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createRopeUntangleResult(performance, workload),
  };
}

const getRopeUntanglePlayRecordScore = createPlayRecordValueReader(
  isRopeUntanglePlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateRopeUntanglePlayScore({ ...performance, workload }).total,
);

const getRopeUntanglePlayRecordTimeDelta = createPlayRecordValueReader(
  isRopeUntanglePlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateRopeUntangleTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const ropeUntanglePlayRecordDefinition = createPlayRecordDefinition({
  gameId: ROPE_UNTANGLE_GAME_ID,
  isRecord: isRopeUntanglePlayRecord,
  getScore: getRopeUntanglePlayRecordScore,
  getTimeDelta: getRopeUntanglePlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "move-delta",
      direction: "lower",
      getValue: createPlayRecordValueReader(
        isRopeUntanglePlayRecord,
        ({ payload: { workload, performance } }) =>
          countRopeUntangleExtraMoves({ ...performance, workload }),
      ),
    },
  ],
  getClearCounts: ({ payload: { workload, performance } }) => ({
    moves: {
      completionMoveCount: performance.completionMoveCount,
      optimalMoveCount: workload.minimumMoveCount,
    },
  }),
});

export const _private = {
  getRopeUntanglePlayRecordScore,
  getRopeUntanglePlayRecordTimeDelta,
};
