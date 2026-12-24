import {
  createPlayRecordId,
  type PlayRecord,
} from "@/features/records/play-record";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import {
  createKotobaAteResult,
  type KotobaAteResult,
} from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import {
  isCurrentKotobaAteProblemIdentity,
  isKotobaAteRecordedProblemIdentity,
  type KotobaAteProblemIdentity,
  type KotobaAteRecordedProblemIdentity,
} from "@/games/kotoba-ate/problem/problem";
import {
  calculateKotobaAtePlayScore,
  calculateKotobaAteTimeDeltaMs,
} from "@/games/kotoba-ate/score";
import type { KotobaAteSessionResult } from "@/games/kotoba-ate/session/session";
import { createProblemId } from "@/games/problem-id";
import {
  isNonNegativeFiniteNumber,
  isPositiveInteger,
  isRecordObject,
} from "@/lib/type-guards";

const KOTOBA_ATE_GAME_ID = "kotoba-ate";
const KOTOBA_ATE_PLAY_RECORD_PAYLOAD_VERSION = 1;

export type KotobaAtePlayRecord = PlayRecord & {
  gameId: typeof KOTOBA_ATE_GAME_ID;
  payloadVersion: typeof KOTOBA_ATE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: {
    difficulty: KotobaAteDifficulty;
    problemIdentity: KotobaAteRecordedProblemIdentity;
    targetGuessCount: number;
    performance: KotobaAteSessionResult;
  };
};

type CreateKotobaAtePlayRecordInput = {
  difficulty: KotobaAteDifficulty;
  problemIdentity: KotobaAteProblemIdentity;
  targetGuessCount: number;
  startedAt: number;
  completedAt: number;
  result: KotobaAteSessionResult;
};

function isRecordedPerformance(
  value: unknown,
): value is KotobaAteSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isPositiveInteger(value.guessCount)
  );
}

export function isKotobaAtePlayRecord(
  record: PlayRecord,
): record is KotobaAtePlayRecord {
  if (
    record.gameId !== KOTOBA_ATE_GAME_ID ||
    record.payloadVersion !== KOTOBA_ATE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }
  const { difficulty, problemIdentity, targetGuessCount, performance } =
    record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isKotobaAteRecordedProblemIdentity(problemIdentity) &&
    isPositiveInteger(targetGuessCount) &&
    isRecordedPerformance(performance)
  );
}

export type KotobaAteRecordedResult = {
  difficulty: KotobaAteDifficulty;
  problemIdentity: KotobaAteProblemIdentity;
  result: KotobaAteResult;
};

export function restoreKotobaAteRecordedResult(
  record: PlayRecord,
): KotobaAteRecordedResult | null {
  if (
    !isKotobaAtePlayRecord(record) ||
    !isCurrentKotobaAteProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }
  const {
    difficulty,
    problemIdentity,
    targetGuessCount,
    performance: { elapsedMs, guessCount },
  } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createKotobaAteResult({ elapsedMs, guessCount }, targetGuessCount),
  };
}

export function createKotobaAtePlayRecord({
  difficulty,
  problemIdentity,
  targetGuessCount,
  startedAt,
  completedAt,
  result: { elapsedMs, guessCount },
}: CreateKotobaAtePlayRecordInput): KotobaAtePlayRecord {
  return {
    // 記録の ID は結果の URL に出るので、答えの分かる seed ではなく問題 ID を使う。
    id: createPlayRecordId([
      KOTOBA_ATE_GAME_ID,
      startedAt,
      completedAt,
      createProblemId(problemIdentity),
    ]),
    gameId: KOTOBA_ATE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: KOTOBA_ATE_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: { ...problemIdentity, conditions: {} },
      targetGuessCount,
      performance: { elapsedMs, guessCount },
    },
  };
}

export function getKotobaAtePlayRecordScore(record: PlayRecord): number | null {
  if (!isKotobaAtePlayRecord(record)) {
    return null;
  }
  const { performance, targetGuessCount } = record.payload;
  return calculateKotobaAtePlayScore({
    elapsedMs: performance.elapsedMs,
    guessCount: performance.guessCount,
    targetGuessCount,
  }).total;
}

export function getKotobaAtePlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isKotobaAtePlayRecord(record)) {
    return null;
  }
  const { performance, targetGuessCount } = record.payload;
  return calculateKotobaAteTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    targetGuessCount,
  });
}

export type KotobaAtePlayRecordMetricId = "play-score" | "time-delta-ms";

export const kotobaAtePlayRecordDefinition = {
  gameId: KOTOBA_ATE_GAME_ID,
  isRecord: isKotobaAtePlayRecord,
  getComparisonKey(record) {
    return isKotobaAtePlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isKotobaAtePlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getKotobaAtePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getKotobaAtePlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<KotobaAtePlayRecordMetricId>;
