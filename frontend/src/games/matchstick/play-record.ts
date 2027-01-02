import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  createPlayRecordId,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createPlayRecordDefinition,
  createPlayRecordValueReader,
} from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import {
  createMatchstickResult,
  type MatchstickResult,
} from "@/games/matchstick/play/use-matchstick-play";
import {
  isCurrentMatchstickProblemIdentity,
  isMatchstickMoveLimit,
  isMatchstickRecordedProblemIdentity,
  type MatchstickProblemIdentity,
  type MatchstickRecordedProblemIdentity,
  type MatchstickSolveWorkload,
} from "@/games/matchstick/problem/problem";
import {
  calculateMatchstickPlayScore,
  calculateMatchstickTimeDeltaMs,
} from "@/games/matchstick/score";
import type { MatchstickSessionResult } from "@/games/matchstick/session/session";

const MATCHSTICK_GAME_ID = "matchstick";
const MATCHSTICK_PLAY_RECORD_PAYLOAD_VERSION = 1;

type MatchstickPlayRecordPayload = {
  difficulty: MatchstickDifficulty;
  problemIdentity: MatchstickRecordedProblemIdentity;
  workload: MatchstickSolveWorkload;
  performance: MatchstickSessionResult;
};

type MatchstickPlayRecord = PlayRecord & {
  gameId: typeof MATCHSTICK_GAME_ID;
  payloadVersion: typeof MATCHSTICK_PLAY_RECORD_PAYLOAD_VERSION;
  payload: MatchstickPlayRecordPayload;
};

type CreateMatchstickPlayRecordInput = {
  difficulty: MatchstickDifficulty;
  problemIdentity: MatchstickProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: MatchstickSessionResult & { workload: MatchstickSolveWorkload };
};

function isMatchstickSolveWorkload(
  value: unknown,
): value is MatchstickSolveWorkload {
  return (
    isRecordObject(value) &&
    isMatchstickMoveLimit(value.moveLimit) &&
    isNonNegativeFiniteNumber(value.calculationCount) &&
    isNonNegativeFiniteNumber(value.unfilteredCalculationCount)
  );
}

function isMatchstickPerformance(
  value: unknown,
): value is MatchstickSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.missedPlacementCount)
  );
}

export function isMatchstickPlayRecord(
  record: PlayRecord,
): record is MatchstickPlayRecord {
  if (
    record.gameId !== MATCHSTICK_GAME_ID ||
    record.payloadVersion !== MATCHSTICK_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isMatchstickRecordedProblemIdentity(problemIdentity) &&
    isMatchstickSolveWorkload(workload) &&
    isMatchstickPerformance(performance)
  );
}

export function createMatchstickPlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateMatchstickPlayRecordInput): MatchstickPlayRecord {
  return {
    id: createPlayRecordId([
      MATCHSTICK_GAME_ID,
      startedAt,
      completedAt,
      // 記録の ID は結果画面の URL に載るので、始めの式の入った seed を使わない。
      createProblemId(problemIdentity),
    ]),
    gameId: MATCHSTICK_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: MATCHSTICK_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: { ...result.workload },
      performance: {
        elapsedMs: result.elapsedMs,
        missedPlacementCount: result.missedPlacementCount,
      },
    },
  };
}

export type MatchstickRecordedResult = {
  difficulty: MatchstickDifficulty;
  problemIdentity: MatchstickProblemIdentity;
  result: MatchstickResult;
};

export function restoreMatchstickRecordedResult(
  record: PlayRecord,
): MatchstickRecordedResult | null {
  if (
    !isMatchstickPlayRecord(record) ||
    !isCurrentMatchstickProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createMatchstickResult(performance, workload),
  };
}

const getMatchstickPlayRecordScore = createPlayRecordValueReader(
  isMatchstickPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateMatchstickPlayScore({ ...performance, workload }).total,
);

const getMatchstickPlayRecordTimeDelta = createPlayRecordValueReader(
  isMatchstickPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateMatchstickTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const matchstickPlayRecordDefinition = createPlayRecordDefinition({
  gameId: MATCHSTICK_GAME_ID,
  isRecord: isMatchstickPlayRecord,
  getScore: getMatchstickPlayRecordScore,
  getTimeDelta: getMatchstickPlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "missed-placement-count",
      direction: "lower",
      getValue: createPlayRecordValueReader(
        isMatchstickPlayRecord,
        ({ payload }) => payload.performance.missedPlacementCount,
      ),
    },
  ],
  getClearCounts: ({ payload }) => ({
    mistakeCount: payload.performance.missedPlacementCount,
  }),
});

export const _private = {
  getMatchstickPlayRecordScore,
  getMatchstickPlayRecordTimeDelta,
};
