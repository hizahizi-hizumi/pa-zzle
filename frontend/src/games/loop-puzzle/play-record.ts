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
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import {
  createLoopPuzzleResult,
  type LoopPuzzleResult,
} from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import {
  isCurrentLoopPuzzleProblemIdentity,
  isLoopPuzzleRecordedProblemIdentity,
  isLoopPuzzleSolveWorkload,
  type LoopPuzzleProblemIdentity,
  type LoopPuzzleRecordedProblemIdentity,
  type LoopPuzzleSolveWorkload,
} from "@/games/loop-puzzle/problem/problem";
import {
  calculateLoopPuzzlePlayScore,
  calculateLoopPuzzleTimeDeltaMs,
} from "@/games/loop-puzzle/score";
import type { LoopPuzzleSessionResult } from "@/games/loop-puzzle/session/session";

const LOOP_PUZZLE_GAME_ID = "loop-puzzle";
const LOOP_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type LoopPuzzlePlayRecordPayload = {
  difficulty: LoopPuzzleDifficulty;
  problemIdentity: LoopPuzzleRecordedProblemIdentity;
  workload: LoopPuzzleSolveWorkload;
  performance: LoopPuzzleSessionResult;
};

export type LoopPuzzlePlayRecord = PlayRecord & {
  gameId: typeof LOOP_PUZZLE_GAME_ID;
  payloadVersion: typeof LOOP_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: LoopPuzzlePlayRecordPayload;
};

type CreateLoopPuzzlePlayRecordInput = {
  difficulty: LoopPuzzleDifficulty;
  problemIdentity: LoopPuzzleProblemIdentity;
  workload: LoopPuzzleSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: LoopPuzzleSessionResult;
};

function isLoopPuzzlePerformance(
  value: unknown,
): value is LoopPuzzleSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.inputCount) &&
    // 待ったは戻す操作が履歴に残るときだけ数えるので、操作の回数を超えない。
    value.undoCount <= value.inputCount
  );
}

export function isLoopPuzzlePlayRecord(
  record: PlayRecord,
): record is LoopPuzzlePlayRecord {
  if (
    record.gameId !== LOOP_PUZZLE_GAME_ID ||
    record.payloadVersion !== LOOP_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isLoopPuzzleRecordedProblemIdentity(problemIdentity) &&
    isLoopPuzzleSolveWorkload(workload) &&
    isLoopPuzzlePerformance(performance)
  );
}

export type LoopPuzzleRecordedResult = {
  difficulty: LoopPuzzleDifficulty;
  problemIdentity: LoopPuzzleProblemIdentity;
  result: LoopPuzzleResult;
};

export function restoreLoopPuzzleRecordedResult(
  record: PlayRecord,
): LoopPuzzleRecordedResult | null {
  if (
    !isLoopPuzzlePlayRecord(record) ||
    !isCurrentLoopPuzzleProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createLoopPuzzleResult(performance, workload),
  };
}

export function createLoopPuzzlePlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateLoopPuzzlePlayRecordInput): LoopPuzzlePlayRecord {
  return {
    id: createPlayRecordId([
      LOOP_PUZZLE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: LOOP_PUZZLE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: LOOP_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        lineCount: workload.lineCount,
        basicStallCount: workload.basicStallCount,
        lookaheadStallCount: workload.lookaheadStallCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
        inputCount: result.inputCount,
      },
    },
  };
}

export function getLoopPuzzlePlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isLoopPuzzlePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateLoopPuzzlePlayScore({
    elapsedMs: performance.elapsedMs,
    workload,
  }).total;
}

export function getLoopPuzzlePlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isLoopPuzzlePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateLoopPuzzleTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type LoopPuzzlePlayRecordMetricId = "play-score" | "time-delta-ms";

export const loopPuzzlePlayRecordDefinition = {
  gameId: LOOP_PUZZLE_GAME_ID,
  isRecord: isLoopPuzzlePlayRecord,
  getComparisonKey(record) {
    return isLoopPuzzlePlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isLoopPuzzlePlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getLoopPuzzlePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getLoopPuzzlePlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<LoopPuzzlePlayRecordMetricId>;
