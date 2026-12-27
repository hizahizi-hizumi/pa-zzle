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
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import {
  createPearlLoopResult,
  type PearlLoopResult,
} from "@/games/pearl-loop/play/use-pearl-loop-play";
import {
  isCurrentPearlLoopProblemIdentity,
  isPearlLoopPlayWorkload,
  isPearlLoopRecordedProblemIdentity,
  type PearlLoopPlayWorkload,
  type PearlLoopProblemIdentity,
  type PearlLoopRecordedProblemIdentity,
} from "@/games/pearl-loop/problem/problem";
import {
  calculatePearlLoopPlayScore,
  calculatePearlLoopTimeDeltaMs,
} from "@/games/pearl-loop/score";
import type { PearlLoopSessionResult } from "@/games/pearl-loop/session/session";

const PEARL_LOOP_GAME_ID = "pearl-loop";
const PEARL_LOOP_PLAY_RECORD_PAYLOAD_VERSION = 1;

type PearlLoopPlayRecordPayload = {
  difficulty: PearlLoopDifficulty;
  problemIdentity: PearlLoopRecordedProblemIdentity;
  workload: PearlLoopPlayWorkload;
  performance: PearlLoopSessionResult;
};

export type PearlLoopPlayRecord = PlayRecord & {
  gameId: typeof PEARL_LOOP_GAME_ID;
  payloadVersion: typeof PEARL_LOOP_PLAY_RECORD_PAYLOAD_VERSION;
  payload: PearlLoopPlayRecordPayload;
};

type CreatePearlLoopPlayRecordInput = {
  difficulty: PearlLoopDifficulty;
  problemIdentity: PearlLoopProblemIdentity;
  workload: PearlLoopPlayWorkload;
  startedAt: number;
  completedAt: number;
  result: PearlLoopSessionResult;
};

function isPearlLoopPerformance(
  value: unknown,
): value is PearlLoopSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount)
  );
}

export function isPearlLoopPlayRecord(
  record: PlayRecord,
): record is PearlLoopPlayRecord {
  if (
    record.gameId !== PEARL_LOOP_GAME_ID ||
    record.payloadVersion !== PEARL_LOOP_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isPearlLoopRecordedProblemIdentity(problemIdentity) &&
    isPearlLoopPlayWorkload(workload) &&
    isPearlLoopPerformance(performance)
  );
}

export type PearlLoopRecordedResult = {
  difficulty: PearlLoopDifficulty;
  problemIdentity: PearlLoopProblemIdentity;
  result: PearlLoopResult;
};

export function restorePearlLoopRecordedResult(
  record: PlayRecord,
): PearlLoopRecordedResult | null {
  if (
    !isPearlLoopPlayRecord(record) ||
    !isCurrentPearlLoopProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createPearlLoopResult(performance, workload),
  };
}

export function createPearlLoopPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreatePearlLoopPlayRecordInput): PearlLoopPlayRecord {
  return {
    id: createPlayRecordId([
      PEARL_LOOP_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: PEARL_LOOP_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: PEARL_LOOP_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        threadCount: workload.threadCount,
        pearlCount: workload.pearlCount,
        roundCount: workload.roundCount,
        stallCount: workload.stallCount,
        lookaheadCount: workload.lookaheadCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
      },
    },
  };
}

export function getPearlLoopPlayRecordScore(record: PlayRecord): number | null {
  if (!isPearlLoopPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculatePearlLoopPlayScore({
    elapsedMs: performance.elapsedMs,
    workload,
  }).total;
}

export function getPearlLoopPlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isPearlLoopPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculatePearlLoopTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type PearlLoopPlayRecordMetricId = "play-score" | "time-delta-ms";

export const pearlLoopPlayRecordDefinition = {
  gameId: PEARL_LOOP_GAME_ID,
  isRecord: isPearlLoopPlayRecord,
  getComparisonKey(record) {
    return isPearlLoopPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isPearlLoopPlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getPearlLoopPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getPearlLoopPlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<PearlLoopPlayRecordMetricId>;
