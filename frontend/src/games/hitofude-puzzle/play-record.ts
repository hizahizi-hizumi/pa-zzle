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
import type { HitofudePuzzleDifficulty } from "@/games/hitofude-puzzle/difficulty";
import {
  createHitofudePuzzleResult,
  type HitofudePuzzleResult,
} from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import {
  type HitofudePuzzleProblemIdentity,
  type HitofudePuzzleRecordedProblemIdentity,
  type HitofudePuzzleSolveWorkload,
  isCurrentHitofudePuzzleProblemIdentity,
  isHitofudePuzzleRecordedProblemIdentity,
  isHitofudePuzzleSolveWorkload,
  isHitofudePuzzleWorkloadOfIdentity,
} from "@/games/hitofude-puzzle/problem/problem";
import {
  calculateHitofudePuzzlePlayScore,
  calculateHitofudePuzzleTimeDeltaMs,
} from "@/games/hitofude-puzzle/score";
import type { HitofudePuzzleSessionResult } from "@/games/hitofude-puzzle/session/session";

const HITOFUDE_PUZZLE_GAME_ID = "hitofude-puzzle";
const HITOFUDE_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type HitofudePuzzlePlayRecordPayload = {
  difficulty: HitofudePuzzleDifficulty;
  problemIdentity: HitofudePuzzleRecordedProblemIdentity;
  workload: HitofudePuzzleSolveWorkload;
  performance: HitofudePuzzleSessionResult;
};

export type HitofudePuzzlePlayRecord = PlayRecord & {
  gameId: typeof HITOFUDE_PUZZLE_GAME_ID;
  payloadVersion: typeof HITOFUDE_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: HitofudePuzzlePlayRecordPayload;
};

type CreateHitofudePuzzlePlayRecordInput = {
  difficulty: HitofudePuzzleDifficulty;
  problemIdentity: HitofudePuzzleProblemIdentity;
  workload: HitofudePuzzleSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: HitofudePuzzleSessionResult;
};

function isHitofudePuzzlePerformance(
  value: unknown,
): value is HitofudePuzzleSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.backtrackCount) &&
    isNonNegativeInteger(value.retractedCellCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.inputCount) &&
    // 待ったは入力1回ぶんを取り消すので、入力回数を超えない。
    value.undoCount <= value.inputCount &&
    // 引き直しは入力か待ったで道を変えたときに高々1回ずつ数えるので、その合計を超えない。
    value.backtrackCount <= value.inputCount + value.undoCount
  );
}

function isWorkloadOfRecordedIdentity(
  workload: HitofudePuzzleSolveWorkload,
  identity: HitofudePuzzleRecordedProblemIdentity,
): boolean {
  return (
    !isCurrentHitofudePuzzleProblemIdentity(identity) ||
    isHitofudePuzzleWorkloadOfIdentity(workload, identity)
  );
}

export function isHitofudePuzzlePlayRecord(
  record: PlayRecord,
): record is HitofudePuzzlePlayRecord {
  if (
    record.gameId !== HITOFUDE_PUZZLE_GAME_ID ||
    record.payloadVersion !== HITOFUDE_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isHitofudePuzzleRecordedProblemIdentity(problemIdentity) &&
    isHitofudePuzzleSolveWorkload(workload) &&
    isWorkloadOfRecordedIdentity(workload, problemIdentity) &&
    isHitofudePuzzlePerformance(performance)
  );
}

function copyPerformance({
  elapsedMs,
  backtrackCount,
  retractedCellCount,
  undoCount,
  restartCount,
  inputCount,
}: HitofudePuzzleSessionResult): HitofudePuzzleSessionResult {
  return {
    elapsedMs,
    backtrackCount,
    retractedCellCount,
    undoCount,
    restartCount,
    inputCount,
  };
}

function copyWorkload({
  openCellCount,
  assumptionCount,
  refutationStepCount,
  longestRefutationLength,
  fatalBranchCount,
}: HitofudePuzzleSolveWorkload): HitofudePuzzleSolveWorkload {
  return {
    openCellCount,
    assumptionCount,
    refutationStepCount,
    longestRefutationLength,
    fatalBranchCount,
  };
}

export type HitofudePuzzleRecordedResult = {
  difficulty: HitofudePuzzleDifficulty;
  problemIdentity: HitofudePuzzleProblemIdentity;
  result: HitofudePuzzleResult;
};

export function restoreHitofudePuzzleRecordedResult(
  record: PlayRecord,
): HitofudePuzzleRecordedResult | null {
  if (
    !isHitofudePuzzlePlayRecord(record) ||
    !isCurrentHitofudePuzzleProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createHitofudePuzzleResult(
      copyPerformance(performance),
      copyWorkload(workload),
    ),
  };
}

export function createHitofudePuzzlePlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateHitofudePuzzlePlayRecordInput): HitofudePuzzlePlayRecord {
  return {
    id: createPlayRecordId([
      HITOFUDE_PUZZLE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: HITOFUDE_PUZZLE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: HITOFUDE_PUZZLE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: copyWorkload(workload),
      performance: copyPerformance(result),
    },
  };
}

export function getHitofudePuzzlePlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isHitofudePuzzlePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateHitofudePuzzlePlayScore({
    elapsedMs: performance.elapsedMs,
    backtrackCount: performance.backtrackCount,
    workload,
  }).total;
}

export function getHitofudePuzzlePlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isHitofudePuzzlePlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateHitofudePuzzleTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type HitofudePuzzlePlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "backtrack-count";

export const hitofudePuzzlePlayRecordDefinition = {
  gameId: HITOFUDE_PUZZLE_GAME_ID,
  isRecord: isHitofudePuzzlePlayRecord,
  getComparisonKey(record) {
    return isHitofudePuzzlePlayRecord(record)
      ? record.payload.difficulty
      : null;
  },
  getClearPerformance(record) {
    return isHitofudePuzzlePlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getHitofudePuzzlePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getHitofudePuzzlePlayRecordTimeDelta,
    },
    {
      id: "backtrack-count",
      direction: "lower",
      getValue(record) {
        return isHitofudePuzzlePlayRecord(record)
          ? record.payload.performance.backtrackCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<HitofudePuzzlePlayRecordMetricId>;
