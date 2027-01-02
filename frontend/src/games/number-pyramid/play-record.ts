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
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import {
  createNumberPyramidResult,
  type NumberPyramidResult,
} from "@/games/number-pyramid/play/use-number-pyramid-play";
import {
  isCurrentNumberPyramidProblemIdentity,
  isNumberPyramidRecordedProblemIdentity,
  type NumberPyramidProblemIdentity,
  type NumberPyramidRecordedProblemIdentity,
  type NumberPyramidSolveWorkload,
} from "@/games/number-pyramid/problem/problem";
import {
  calculateNumberPyramidPlayScore,
  calculateNumberPyramidTimeDeltaMs,
} from "@/games/number-pyramid/score";
import type { NumberPyramidSessionResult } from "@/games/number-pyramid/session/session";

const NUMBER_PYRAMID_GAME_ID = "number-pyramid";
const NUMBER_PYRAMID_PLAY_RECORD_PAYLOAD_VERSION = 1;

type NumberPyramidPlayRecordPayload = {
  difficulty: NumberPyramidDifficulty;
  problemIdentity: NumberPyramidRecordedProblemIdentity;
  workload: NumberPyramidSolveWorkload;
  performance: NumberPyramidSessionResult;
};

type NumberPyramidPlayRecord = PlayRecord & {
  gameId: typeof NUMBER_PYRAMID_GAME_ID;
  payloadVersion: typeof NUMBER_PYRAMID_PLAY_RECORD_PAYLOAD_VERSION;
  payload: NumberPyramidPlayRecordPayload;
};

type CreateNumberPyramidPlayRecordInput = {
  difficulty: NumberPyramidDifficulty;
  problemIdentity: NumberPyramidProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: NumberPyramidSessionResult & {
    workload: NumberPyramidSolveWorkload;
  };
};

function isNumberPyramidSolveWorkload(
  value: unknown,
): value is NumberPyramidSolveWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.readingCount) &&
    isPositiveInteger(value.triedCount) &&
    isNonNegativeInteger(value.sumCount) &&
    isPositiveInteger(value.enteredCellCount) &&
    isPositiveInteger(value.keyPressCount)
  );
}

function isNumberPyramidPerformance(
  value: unknown,
): value is NumberPyramidSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.correctionCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount)
  );
}

export function isNumberPyramidPlayRecord(
  record: PlayRecord,
): record is NumberPyramidPlayRecord {
  if (
    record.gameId !== NUMBER_PYRAMID_GAME_ID ||
    record.payloadVersion !== NUMBER_PYRAMID_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isNumberPyramidRecordedProblemIdentity(problemIdentity) &&
    isNumberPyramidSolveWorkload(workload) &&
    isNumberPyramidPerformance(performance)
  );
}

export function createNumberPyramidPlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateNumberPyramidPlayRecordInput): NumberPyramidPlayRecord {
  return {
    id: createPlayRecordId([
      NUMBER_PYRAMID_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: NUMBER_PYRAMID_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: NUMBER_PYRAMID_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: { ...result.workload },
      performance: {
        elapsedMs: result.elapsedMs,
        correctionCount: result.correctionCount,
        undoCount: result.undoCount,
        restartCount: result.restartCount,
      },
    },
  };
}

export type NumberPyramidRecordedResult = {
  difficulty: NumberPyramidDifficulty;
  problemIdentity: NumberPyramidProblemIdentity;
  result: NumberPyramidResult;
};

export function restoreNumberPyramidRecordedResult(
  record: PlayRecord,
): NumberPyramidRecordedResult | null {
  if (
    !isNumberPyramidPlayRecord(record) ||
    !isCurrentNumberPyramidProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createNumberPyramidResult(performance, workload),
  };
}

const getNumberPyramidPlayRecordScore = createPlayRecordValueReader(
  isNumberPyramidPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateNumberPyramidPlayScore({ ...performance, workload }).total,
);

const getNumberPyramidPlayRecordTimeDelta = createPlayRecordValueReader(
  isNumberPyramidPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateNumberPyramidTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const numberPyramidPlayRecordDefinition = createPlayRecordDefinition({
  gameId: NUMBER_PYRAMID_GAME_ID,
  isRecord: isNumberPyramidPlayRecord,
  getScore: getNumberPyramidPlayRecordScore,
  getTimeDelta: getNumberPyramidPlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "correction-count",
      direction: "lower",
      getValue: createPlayRecordValueReader(
        isNumberPyramidPlayRecord,
        ({ payload }) => payload.performance.correctionCount,
      ),
    },
  ],
});

export const _private = {
  getNumberPyramidPlayRecordScore,
  getNumberPyramidPlayRecordTimeDelta,
};
