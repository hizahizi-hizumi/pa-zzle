import {
  createPlayRecordId,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import {
  createTentsResult,
  type TentsResult,
} from "@/games/tents/play/use-tents-play";
import {
  isCurrentTentsProblemIdentity,
  isTentsRecordedProblemIdentity,
  isTentsSolveWorkload,
  type TentsProblemIdentity,
  type TentsRecordedProblemIdentity,
  type TentsSolveWorkload,
} from "@/games/tents/problem/problem";
import {
  calculateTentsPlayScore,
  calculateTentsTimeDeltaMs,
} from "@/games/tents/score";
import type { TentsSessionResult } from "@/games/tents/session/session";

const TENTS_GAME_ID = "tents";
const TENTS_PLAY_RECORD_PAYLOAD_VERSION = 1;

type TentsPlayRecordPayload = {
  difficulty: TentsDifficulty;
  problemIdentity: TentsRecordedProblemIdentity;
  workload: TentsSolveWorkload;
  performance: TentsSessionResult;
};

export type TentsPlayRecord = PlayRecord & {
  gameId: typeof TENTS_GAME_ID;
  payloadVersion: typeof TENTS_PLAY_RECORD_PAYLOAD_VERSION;
  payload: TentsPlayRecordPayload;
};

type CreateTentsPlayRecordInput = {
  difficulty: TentsDifficulty;
  problemIdentity: TentsProblemIdentity;
  workload: TentsSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: TentsSessionResult;
};

function isTentsPerformance(value: unknown): value is TentsSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.removedTentCount) &&
    isNonNegativeInteger(value.alreadyPitchedRemovedTentCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.inputCount) &&
    // 外したテントは張るときに、待ったは戻す操作が履歴に残るときに、それぞれ1回以上押しているので、押した回数を超えない。
    value.removedTentCount <= value.inputCount &&
    value.alreadyPitchedRemovedTentCount <=
      Math.max(0, value.removedTentCount - 1) &&
    value.undoCount <= value.inputCount
  );
}

export function isTentsPlayRecord(
  record: PlayRecord,
): record is TentsPlayRecord {
  if (
    record.gameId !== TENTS_GAME_ID ||
    record.payloadVersion !== TENTS_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isTentsRecordedProblemIdentity(problemIdentity) &&
    isTentsSolveWorkload(workload) &&
    isTentsPerformance(performance)
  );
}

export type TentsRecordedResult = {
  difficulty: TentsDifficulty;
  problemIdentity: TentsProblemIdentity;
  result: TentsResult;
};

export function restoreTentsRecordedResult(
  record: PlayRecord,
): TentsRecordedResult | null {
  if (
    !isTentsPlayRecord(record) ||
    !isCurrentTentsProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createTentsResult(performance, workload),
  };
}

export function createTentsPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateTentsPlayRecordInput): TentsPlayRecord {
  return {
    id: createPlayRecordId([
      TENTS_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: TENTS_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: TENTS_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: { ...workload },
      performance: {
        elapsedMs: result.elapsedMs,
        removedTentCount: result.removedTentCount,
        alreadyPitchedRemovedTentCount: result.alreadyPitchedRemovedTentCount,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
        inputCount: result.inputCount,
      },
    },
  };
}

export function getTentsPlayRecordScore(record: PlayRecord): number | null {
  if (!isTentsPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateTentsPlayScore({ ...performance, workload }).total;
}

export function getTentsPlayRecordTimeDelta(record: PlayRecord): number | null {
  if (!isTentsPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateTentsTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type TentsPlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "removed-tent-count";

export const tentsPlayRecordDefinition = {
  gameId: TENTS_GAME_ID,
  isRecord: isTentsPlayRecord,
  getComparisonKey(record) {
    return isTentsPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isTentsPlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getTentsPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getTentsPlayRecordTimeDelta,
    },
    {
      id: "removed-tent-count",
      direction: "lower",
      getValue(record) {
        return isTentsPlayRecord(record)
          ? record.payload.performance.removedTentCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<TentsPlayRecordMetricId>;
