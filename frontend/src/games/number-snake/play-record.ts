import {
  createPlayRecordId,
  type PlayRecord,
} from "@/features/records/play-record";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import {
  createNumberSnakeResult,
  type NumberSnakeResult,
} from "@/games/number-snake/play/use-number-snake-play";
import {
  isCurrentNumberSnakeProblemIdentity,
  isNumberSnakeRecordedProblemIdentity,
  isNumberSnakeSolveWorkload,
  type NumberSnakeProblemIdentity,
  type NumberSnakeRecordedProblemIdentity,
  type NumberSnakeSolveWorkload,
} from "@/games/number-snake/problem/problem";
import {
  calculateNumberSnakePlayScore,
  calculateNumberSnakeTimeDeltaMs,
} from "@/games/number-snake/score";
import type { NumberSnakeSessionResult } from "@/games/number-snake/session/session";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

const NUMBER_SNAKE_GAME_ID = "number-snake";
const NUMBER_SNAKE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type NumberSnakePlayRecordPayload = {
  difficulty: NumberSnakeDifficulty;
  problemIdentity: NumberSnakeRecordedProblemIdentity;
  workload: NumberSnakeSolveWorkload;
  performance: NumberSnakeSessionResult;
};

export type NumberSnakePlayRecord = PlayRecord & {
  gameId: typeof NUMBER_SNAKE_GAME_ID;
  payloadVersion: typeof NUMBER_SNAKE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: NumberSnakePlayRecordPayload;
};

type CreateNumberSnakePlayRecordInput = {
  difficulty: NumberSnakeDifficulty;
  problemIdentity: NumberSnakeProblemIdentity;
  workload: NumberSnakeSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: NumberSnakeSessionResult;
};

function isNumberSnakePerformance(
  value: unknown,
): value is NumberSnakeSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.withdrawalCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.inputCount) &&
    // 外した回数と待ったの回数は、それぞれ別の盤面を変えた操作に対応するので、その回数を超えない。
    value.withdrawalCount <= value.inputCount &&
    value.undoCount <= value.inputCount
  );
}

export function isNumberSnakePlayRecord(
  record: PlayRecord,
): record is NumberSnakePlayRecord {
  if (
    record.gameId !== NUMBER_SNAKE_GAME_ID ||
    record.payloadVersion !== NUMBER_SNAKE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isNumberSnakeRecordedProblemIdentity(problemIdentity) &&
    isNumberSnakeSolveWorkload(workload) &&
    isNumberSnakePerformance(performance)
  );
}

export type NumberSnakeRecordedResult = {
  difficulty: NumberSnakeDifficulty;
  problemIdentity: NumberSnakeProblemIdentity;
  result: NumberSnakeResult;
};

export function restoreNumberSnakeRecordedResult(
  record: PlayRecord,
): NumberSnakeRecordedResult | null {
  if (
    !isNumberSnakePlayRecord(record) ||
    !isCurrentNumberSnakeProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createNumberSnakeResult(performance, workload),
  };
}

export function createNumberSnakePlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateNumberSnakePlayRecordInput): NumberSnakePlayRecord {
  return {
    id: createPlayRecordId([
      NUMBER_SNAKE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: NUMBER_SNAKE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: NUMBER_SNAKE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        hiddenNumberCount: workload.hiddenNumberCount,
        cellReadingCount: workload.cellReadingCount,
        immediateContradictionCount: workload.immediateContradictionCount,
        lookaheadCount: workload.lookaheadCount,
        heldNumberCount: workload.heldNumberCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        withdrawalCount: result.withdrawalCount,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
        inputCount: result.inputCount,
      },
    },
  };
}

export function getNumberSnakePlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isNumberSnakePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateNumberSnakePlayScore({ ...performance, workload }).total;
}

export function getNumberSnakePlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isNumberSnakePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateNumberSnakeTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type NumberSnakePlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "withdrawal-count";

export const numberSnakePlayRecordDefinition = {
  gameId: NUMBER_SNAKE_GAME_ID,
  isRecord: isNumberSnakePlayRecord,
  getComparisonKey(record) {
    return isNumberSnakePlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isNumberSnakePlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getNumberSnakePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getNumberSnakePlayRecordTimeDelta,
    },
    {
      id: "withdrawal-count",
      direction: "lower",
      getValue(record) {
        return isNumberSnakePlayRecord(record)
          ? record.payload.performance.withdrawalCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<NumberSnakePlayRecordMetricId>;
