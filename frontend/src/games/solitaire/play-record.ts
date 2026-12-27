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
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { SolitaireDifficulty } from "@/games/solitaire/difficulty";
import {
  createSolitaireResult,
  type SolitaireResult,
} from "@/games/solitaire/play/use-solitaire-play";
import {
  isCurrentSolitaireProblemIdentity,
  isSolitaireRecordedProblemIdentity,
  type SolitaireProblemIdentity,
  type SolitaireRecordedProblemIdentity,
} from "@/games/solitaire/problem/problem";
import {
  isSolitaireSolveWorkload,
  type SolitaireSolveWorkload,
} from "@/games/solitaire/problem/workload";
import { SOLITAIRE_CARD_COUNT } from "@/games/solitaire/puzzle/card";
import {
  calculateSolitairePlayScore,
  calculateSolitaireTimeDeltaMs,
} from "@/games/solitaire/score";
import type { SolitaireSessionResult } from "@/games/solitaire/session/session";

const SOLITAIRE_GAME_ID = "solitaire";
const SOLITAIRE_PLAY_RECORD_PAYLOAD_VERSION = 1;

type SolitairePlayPerformance = SolitaireSessionResult;

type SolitairePlayRecordPayload = {
  difficulty: SolitaireDifficulty;
  problemIdentity: SolitaireRecordedProblemIdentity;
  workload: SolitaireSolveWorkload;
  performance: SolitairePlayPerformance;
};

type SolitairePlayRecord = PlayRecord & {
  gameId: typeof SOLITAIRE_GAME_ID;
  payloadVersion: typeof SOLITAIRE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: SolitairePlayRecordPayload;
};

type CreateSolitairePlayRecordInput = {
  difficulty: SolitaireDifficulty;
  problemIdentity: SolitaireProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: SolitairePlayPerformance & { workload: SolitaireSolveWorkload };
};

function isSolitairePerformance(
  value: unknown,
): value is SolitairePlayPerformance {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isPositiveInteger(value.moveCount) &&
    // クリアには52枚を組札に送る手が少なくとも52手要る。
    value.moveCount >= SOLITAIRE_CARD_COUNT &&
    isNonNegativeInteger(value.undoCount) &&
    value.undoCount <= value.moveCount &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.retractedMoveCount) &&
    value.retractedMoveCount <= value.moveCount
  );
}

export function isSolitairePlayRecord(
  record: PlayRecord,
): record is SolitairePlayRecord {
  if (
    record.gameId !== SOLITAIRE_GAME_ID ||
    record.payloadVersion !== SOLITAIRE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isSolitaireRecordedProblemIdentity(problemIdentity) &&
    isSolitaireSolveWorkload(workload) &&
    isSolitairePerformance(performance)
  );
}

function copyPerformance({
  elapsedMs,
  moveCount,
  undoCount,
  restartCount,
  retractedMoveCount,
}: SolitairePlayPerformance): SolitairePlayPerformance {
  return { elapsedMs, moveCount, undoCount, restartCount, retractedMoveCount };
}

function copyWorkload({
  extraMoveCount,
}: SolitaireSolveWorkload): SolitaireSolveWorkload {
  return { extraMoveCount };
}

export function createSolitairePlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateSolitairePlayRecordInput): SolitairePlayRecord {
  return {
    id: createPlayRecordId([
      SOLITAIRE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: SOLITAIRE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: SOLITAIRE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: copyWorkload(result.workload),
      performance: copyPerformance(result),
    },
  };
}

export type SolitaireRecordedResult = {
  difficulty: SolitaireDifficulty;
  problemIdentity: SolitaireProblemIdentity;
  result: SolitaireResult;
};

export function restoreSolitaireRecordedResult(
  record: PlayRecord,
): SolitaireRecordedResult | null {
  if (
    !isSolitairePlayRecord(record) ||
    !isCurrentSolitaireProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createSolitaireResult(
      copyPerformance(performance),
      copyWorkload(workload),
    ),
  };
}

function getSolitairePlayRecordScore(record: PlayRecord): number | null {
  if (!isSolitairePlayRecord(record)) {
    return null;
  }
  const { workload, performance } = record.payload;
  return calculateSolitairePlayScore({
    elapsedMs: performance.elapsedMs,
    workload,
    retractedMoveCount: performance.retractedMoveCount,
  }).total;
}

function getSolitairePlayRecordTimeDelta(record: PlayRecord): number | null {
  if (!isSolitairePlayRecord(record)) {
    return null;
  }
  const { workload, performance } = record.payload;
  return calculateSolitaireTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type SolitairePlayRecordMetricId = "play-score" | "time-delta-ms";

export const solitairePlayRecordDefinition = {
  gameId: SOLITAIRE_GAME_ID,
  isRecord: isSolitairePlayRecord,
  getComparisonKey(record) {
    return isSolitairePlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isSolitairePlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getSolitairePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getSolitairePlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<SolitairePlayRecordMetricId>;

export const _private = {
  getSolitairePlayRecordScore,
  getSolitairePlayRecordTimeDelta,
};
