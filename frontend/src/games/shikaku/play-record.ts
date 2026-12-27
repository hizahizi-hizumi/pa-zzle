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
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import {
  createShikakuResult,
  type ShikakuResult,
} from "@/games/shikaku/play/use-shikaku-play";
import {
  isCurrentShikakuProblemIdentity,
  isShikakuRecordedProblemIdentity,
  isShikakuSolveWorkload,
  type ShikakuProblemIdentity,
  type ShikakuRecordedProblemIdentity,
  type ShikakuSolveWorkload,
} from "@/games/shikaku/problem/problem";
import {
  calculateShikakuPlayScore,
  calculateShikakuTimeDeltaMs,
} from "@/games/shikaku/score";
import type { ShikakuSessionResult } from "@/games/shikaku/session/session";

const SHIKAKU_GAME_ID = "shikaku";
const SHIKAKU_PLAY_RECORD_PAYLOAD_VERSION = 1;

type ShikakuPlayRecordPayload = {
  difficulty: ShikakuDifficulty;
  problemIdentity: ShikakuRecordedProblemIdentity;
  workload: ShikakuSolveWorkload;
  performance: ShikakuSessionResult;
};

export type ShikakuPlayRecord = PlayRecord & {
  gameId: typeof SHIKAKU_GAME_ID;
  payloadVersion: typeof SHIKAKU_PLAY_RECORD_PAYLOAD_VERSION;
  payload: ShikakuPlayRecordPayload;
};

type CreateShikakuPlayRecordInput = {
  difficulty: ShikakuDifficulty;
  problemIdentity: ShikakuProblemIdentity;
  workload: ShikakuSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: ShikakuSessionResult;
};

function isShikakuPerformance(value: unknown): value is ShikakuSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.misplacedRectangleCount) &&
    isNonNegativeInteger(value.moveCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.undoCount) &&
    // 置き違いの四角は引くときに、待ったは戻す手が履歴に残るときに、それぞれ1手以上かかっているので、手の数を超えない。
    value.misplacedRectangleCount <= value.moveCount &&
    value.undoCount <= value.moveCount
  );
}

export function isShikakuPlayRecord(
  record: PlayRecord,
): record is ShikakuPlayRecord {
  if (
    record.gameId !== SHIKAKU_GAME_ID ||
    record.payloadVersion !== SHIKAKU_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isShikakuRecordedProblemIdentity(problemIdentity) &&
    isShikakuSolveWorkload(workload) &&
    isShikakuPerformance(performance)
  );
}

export type ShikakuRecordedResult = {
  difficulty: ShikakuDifficulty;
  problemIdentity: ShikakuProblemIdentity;
  result: ShikakuResult;
};

export function restoreShikakuRecordedResult(
  record: PlayRecord,
): ShikakuRecordedResult | null {
  if (
    !isShikakuPlayRecord(record) ||
    !isCurrentShikakuProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createShikakuResult(performance, workload),
  };
}

export function createShikakuPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateShikakuPlayRecordInput): ShikakuPlayRecord {
  return {
    id: createPlayRecordId([
      SHIKAKU_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: SHIKAKU_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: SHIKAKU_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        clueCount: workload.clueCount,
        basicReadingCount: workload.basicReadingCount,
        oneAheadCount: workload.oneAheadCount,
        deepLookaheadCount: workload.deepLookaheadCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        misplacedRectangleCount: result.misplacedRectangleCount,
        moveCount: result.moveCount,
        restartCount: result.restartCount,
        undoCount: result.undoCount,
      },
    },
  };
}

function getShikakuPlayRecordScore(record: PlayRecord): number | null {
  if (!isShikakuPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateShikakuPlayScore({ ...performance, workload }).total;
}

function getShikakuPlayRecordTimeDelta(record: PlayRecord): number | null {
  if (!isShikakuPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateShikakuTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type ShikakuPlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "misplaced-rectangle-count";

export const shikakuPlayRecordDefinition = {
  gameId: SHIKAKU_GAME_ID,
  isRecord: isShikakuPlayRecord,
  getComparisonKey(record) {
    return isShikakuPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isShikakuPlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getShikakuPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getShikakuPlayRecordTimeDelta,
    },
    {
      id: "misplaced-rectangle-count",
      direction: "lower",
      getValue(record) {
        return isShikakuPlayRecord(record)
          ? record.payload.performance.misplacedRectangleCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<ShikakuPlayRecordMetricId>;

export const _private = {
  getShikakuPlayRecordScore,
  getShikakuPlayRecordTimeDelta,
};
