import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { createPlayRecordId } from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createPlayRecordDefinition,
  createPlayRecordValueReader,
} from "@/features/records/play-record-definition";
import {
  parseDifficultyLevel,
  parseRecordedDifficulty,
} from "@/games/difficulty";
import type {
  WaterSortDifficulty,
  WaterSortRecordedDifficulty,
} from "@/games/water-sort/difficulty";
import {
  createWaterSortResult,
  type WaterSortResult,
} from "@/games/water-sort/play/use-water-sort-play";
import {
  isCurrentWaterSortProblemIdentity,
  isWaterSortRecordedProblemIdentity,
  type WaterSortProblemIdentity,
  type WaterSortRecordedProblemIdentity,
} from "@/games/water-sort/problem/problem";
import {
  calculateWaterSortMoveDelta,
  calculateWaterSortPlayScore,
  calculateWaterSortTimeDeltaMs,
} from "@/games/water-sort/score";

const WATER_SORT_PLAY_RECORD_PAYLOAD_VERSION = 2;
const WATER_SORT_GAME_ID = "water-sort";

type WaterSortPlayPerformanceV1 = {
  elapsedMs: number;
  moveCount: number;
  undoCount: number;
  restartCount: number;
  optimalMoveCount: number;
};

type WaterSortPlayPerformance = WaterSortPlayPerformanceV1 & {
  completionMoveCount: number;
};

type WaterSortPlayRecordPayloadV1 = {
  difficulty: WaterSortRecordedDifficulty;
  problemIdentity: WaterSortRecordedProblemIdentity;
  performance: WaterSortPlayPerformanceV1;
};

type WaterSortPlayRecordPayload = {
  difficulty: WaterSortRecordedDifficulty;
  problemIdentity: WaterSortRecordedProblemIdentity;
  performance: WaterSortPlayPerformance;
};

type WaterSortPlayRecordV1 = PlayRecord & {
  gameId: typeof WATER_SORT_GAME_ID;
  payloadVersion: 1;
  payload: WaterSortPlayRecordPayloadV1;
};

export type WaterSortPlayRecord = PlayRecord & {
  gameId: typeof WATER_SORT_GAME_ID;
  payloadVersion: typeof WATER_SORT_PLAY_RECORD_PAYLOAD_VERSION;
  payload: WaterSortPlayRecordPayload;
};

type RecognizedWaterSortPlayRecord =
  | WaterSortPlayRecordV1
  | WaterSortPlayRecord;

type CreateWaterSortPlayRecordInput = {
  difficulty: WaterSortDifficulty;
  problemIdentity: WaterSortProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: WaterSortPlayPerformance;
};

function isWaterSortPerformanceV1(
  value: unknown,
): value is WaterSortPlayPerformanceV1 {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.moveCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.optimalMoveCount)
  );
}

function isWaterSortPerformance(
  value: unknown,
): value is WaterSortPlayPerformance {
  return (
    isWaterSortPerformanceV1(value) &&
    "completionMoveCount" in value &&
    isNonNegativeInteger(value.completionMoveCount) &&
    value.completionMoveCount <= value.moveCount
  );
}

export function isWaterSortPlayRecord(
  record: PlayRecord,
): record is RecognizedWaterSortPlayRecord {
  if (record.gameId !== WATER_SORT_GAME_ID || !isRecordObject(record.payload)) {
    return false;
  }

  const { difficulty, problemIdentity, performance } = record.payload;
  if (
    typeof difficulty !== "string" ||
    parseRecordedDifficulty(difficulty) === undefined ||
    !isWaterSortRecordedProblemIdentity(problemIdentity)
  ) {
    return false;
  }

  if (record.payloadVersion === 1) {
    return isWaterSortPerformanceV1(performance);
  }

  return (
    record.payloadVersion === WATER_SORT_PLAY_RECORD_PAYLOAD_VERSION &&
    isWaterSortPerformance(performance)
  );
}

export type WaterSortRecordedResult = {
  difficulty: WaterSortDifficulty;
  problemIdentity: WaterSortProblemIdentity;
  result: WaterSortResult;
};

export function restoreWaterSortRecordedResult(
  record: PlayRecord,
): WaterSortRecordedResult | null {
  if (
    !isWaterSortPlayRecord(record) ||
    record.payloadVersion !== WATER_SORT_PLAY_RECORD_PAYLOAD_VERSION ||
    !isCurrentWaterSortProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const difficulty = parseDifficultyLevel(record.payload.difficulty);
  if (difficulty === undefined) {
    return null;
  }

  const { problemIdentity, performance } = record.payload;
  const { optimalMoveCount, ...sessionResult } = performance;
  return {
    difficulty,
    problemIdentity,
    result: createWaterSortResult(
      sessionResult,
      optimalMoveCount,
      problemIdentity.conditions.colorCount,
    ),
  };
}

export function createWaterSortPlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateWaterSortPlayRecordInput): WaterSortPlayRecord {
  return {
    id: createPlayRecordId([
      WATER_SORT_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
      problemIdentity.generationAttempt,
    ]),
    gameId: WATER_SORT_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: WATER_SORT_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      performance: {
        elapsedMs: result.elapsedMs,
        moveCount: result.moveCount,
        completionMoveCount: result.completionMoveCount,
        undoCount: result.undoCount,
        restartCount: result.restartCount,
        optimalMoveCount: result.optimalMoveCount,
      },
    },
  };
}

function getCompletionMoveCount(
  record: RecognizedWaterSortPlayRecord,
): number | null {
  if (record.payloadVersion === WATER_SORT_PLAY_RECORD_PAYLOAD_VERSION) {
    return record.payload.performance.completionMoveCount;
  }

  const { moveCount, undoCount, restartCount } = record.payload.performance;
  return restartCount === 0 ? Math.max(0, moveCount - undoCount) : null;
}

export const getWaterSortPlayRecordCompletionMoveCount =
  createPlayRecordValueReader(isWaterSortPlayRecord, getCompletionMoveCount);

export const getWaterSortPlayRecordScore = createPlayRecordValueReader(
  isWaterSortPlayRecord,
  (record) => {
    const completionMoveCount = getCompletionMoveCount(record);
    if (completionMoveCount === null) {
      return null;
    }

    const { elapsedMs, moveCount, optimalMoveCount } =
      record.payload.performance;
    return calculateWaterSortPlayScore({
      elapsedMs,
      moveCount,
      completionMoveCount,
      optimalMoveCount,
      colorCount: record.payload.problemIdentity.conditions.colorCount,
    }).total;
  },
);

export const getWaterSortPlayRecordTimeDelta = createPlayRecordValueReader(
  isWaterSortPlayRecord,
  (record) => {
    const { elapsedMs, optimalMoveCount } = record.payload.performance;
    return calculateWaterSortTimeDeltaMs({
      elapsedMs,
      optimalMoveCount,
      colorCount: record.payload.problemIdentity.conditions.colorCount,
    });
  },
);

export const getWaterSortPlayRecordMoveDelta = createPlayRecordValueReader(
  isWaterSortPlayRecord,
  (record) => {
    const completionMoveCount = getCompletionMoveCount(record);
    if (completionMoveCount === null) {
      return null;
    }

    return calculateWaterSortMoveDelta({
      completionMoveCount,
      optimalMoveCount: record.payload.performance.optimalMoveCount,
    });
  },
);

export const waterSortPlayRecordDefinition = createPlayRecordDefinition({
  gameId: WATER_SORT_GAME_ID,
  isRecord: isWaterSortPlayRecord,
  getScore: getWaterSortPlayRecordScore,
  getTimeDelta: getWaterSortPlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "move-delta",
      direction: "lower",
      getValue: getWaterSortPlayRecordMoveDelta,
    },
  ],
  getClearCounts(record) {
    const completionMoveCount = getCompletionMoveCount(record);
    const { optimalMoveCount } = record.payload.performance;
    return completionMoveCount === null
      ? {}
      : { moves: { completionMoveCount, optimalMoveCount } };
  },
});
