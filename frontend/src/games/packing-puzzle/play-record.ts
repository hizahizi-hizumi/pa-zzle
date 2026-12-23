import {
  createPlayRecordId,
  type PlayRecord,
} from "@/features/records/play-record";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import {
  createPackingPuzzleResult,
  type PackingPuzzleResult,
} from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import {
  isCurrentPackingPuzzleProblemIdentity,
  isPackingPuzzleRecordedProblemIdentity,
  type PackingPuzzleProblemIdentity,
  type PackingPuzzleRecordedProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  isPackingPuzzleWorkload,
  isPackingPuzzleWorkloadOfIdentity,
  type PackingPuzzleWorkload,
} from "@/games/packing-puzzle/problem/workload";
import {
  calculatePackingPuzzlePlayScore,
  calculatePackingPuzzleTimeDeltaMs,
} from "@/games/packing-puzzle/score";
import type { PackingPuzzleSessionResult } from "@/games/packing-puzzle/session/session";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

const PACKING_PUZZLE_GAME_ID = "packing-puzzle";
const PACKING_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type PackingPuzzlePlayRecordPayload = {
  difficulty: PackingPuzzleDifficulty;
  problemIdentity: PackingPuzzleRecordedProblemIdentity;
  workload: PackingPuzzleWorkload;
  performance: PackingPuzzleSessionResult;
};

export type PackingPuzzlePlayRecord = PlayRecord & {
  gameId: typeof PACKING_PUZZLE_GAME_ID;
  payloadVersion: typeof PACKING_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: PackingPuzzlePlayRecordPayload;
};

type CreatePackingPuzzlePlayRecordInput = {
  difficulty: PackingPuzzleDifficulty;
  problemIdentity: PackingPuzzleProblemIdentity;
  workload: PackingPuzzleWorkload;
  startedAt: number;
  completedAt: number;
  result: PackingPuzzleSessionResult;
};

function isPackingPuzzlePerformance(
  value: unknown,
): value is PackingPuzzleSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.placeCount) &&
    isNonNegativeInteger(value.returnCount) &&
    isNonNegativeInteger(value.restartCount) &&
    // 手元へ戻せるのは置いたピースだけなので、置いた回数を超えない。
    value.returnCount <= value.placeCount
  );
}

function isWorkloadOfRecordedIdentity(
  workload: PackingPuzzleWorkload,
  identity: PackingPuzzleRecordedProblemIdentity,
): boolean {
  return (
    !isCurrentPackingPuzzleProblemIdentity(identity) ||
    isPackingPuzzleWorkloadOfIdentity(workload, identity)
  );
}

export function isPackingPuzzlePlayRecord(
  record: PlayRecord,
): record is PackingPuzzlePlayRecord {
  if (
    record.gameId !== PACKING_PUZZLE_GAME_ID ||
    record.payloadVersion !== PACKING_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isPackingPuzzleRecordedProblemIdentity(problemIdentity) &&
    isPackingPuzzleWorkload(workload) &&
    isWorkloadOfRecordedIdentity(workload, problemIdentity) &&
    isPackingPuzzlePerformance(performance)
  );
}

function copyWorkload({
  pieceCount,
  rotationCount,
  lookaheadStepCount,
  imaginedPlacementCount,
}: PackingPuzzleWorkload): PackingPuzzleWorkload {
  return {
    pieceCount,
    rotationCount,
    lookaheadStepCount,
    imaginedPlacementCount,
  };
}

function copyPerformance({
  elapsedMs,
  placeCount,
  returnCount,
  restartCount,
}: PackingPuzzleSessionResult): PackingPuzzleSessionResult {
  return { elapsedMs, placeCount, returnCount, restartCount };
}

export type PackingPuzzleRecordedResult = {
  difficulty: PackingPuzzleDifficulty;
  problemIdentity: PackingPuzzleProblemIdentity;
  result: PackingPuzzleResult;
};

export function restorePackingPuzzleRecordedResult(
  record: PlayRecord,
): PackingPuzzleRecordedResult | null {
  if (
    !isPackingPuzzlePlayRecord(record) ||
    !isCurrentPackingPuzzleProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createPackingPuzzleResult(
      copyPerformance(performance),
      copyWorkload(workload),
    ),
  };
}

export function createPackingPuzzlePlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreatePackingPuzzlePlayRecordInput): PackingPuzzlePlayRecord {
  return {
    id: createPlayRecordId([
      PACKING_PUZZLE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: PACKING_PUZZLE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: PACKING_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: {
          initialRotations: [...problemIdentity.conditions.initialRotations],
        },
      },
      workload: copyWorkload(workload),
      performance: copyPerformance(result),
    },
  };
}

export function getPackingPuzzlePlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isPackingPuzzlePlayRecord(record)) {
    return null;
  }
  const { workload, performance } = record.payload;
  return calculatePackingPuzzlePlayScore({
    elapsedMs: performance.elapsedMs,
    workload,
  }).total;
}

export function getPackingPuzzlePlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isPackingPuzzlePlayRecord(record)) {
    return null;
  }
  const { workload, performance } = record.payload;
  return calculatePackingPuzzleTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type PackingPuzzlePlayRecordMetricId = "play-score" | "time-delta-ms";

export const packingPuzzlePlayRecordDefinition = {
  gameId: PACKING_PUZZLE_GAME_ID,
  isRecord: isPackingPuzzlePlayRecord,
  getComparisonKey(record) {
    return isPackingPuzzlePlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isPackingPuzzlePlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getPackingPuzzlePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getPackingPuzzlePlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<PackingPuzzlePlayRecordMetricId>;
