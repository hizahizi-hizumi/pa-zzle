import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  createPlayRecordId,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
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
  KOTOBA_ATE_TARGET_GUESS_COUNT,
  type KotobaAtePlayScoreInput,
} from "@/games/kotoba-ate/score";
import type { KotobaAteSessionResult } from "@/games/kotoba-ate/session/session";

const KOTOBA_ATE_GAME_ID = "kotoba-ate";
const KOTOBA_ATE_PLAY_RECORD_PAYLOAD_VERSION = 2;

type KotobaAtePlayRecordPayload = {
  difficulty: KotobaAteDifficulty;
  problemIdentity: KotobaAteRecordedProblemIdentity;
  wordLength: number;
  performance: KotobaAteSessionResult;
};

/** 答えが4文字だけで、目安の回数が問題ごとに違う版の記録。 */
type KotobaAtePlayRecordPayloadV1 = Omit<
  KotobaAtePlayRecordPayload,
  "wordLength"
> & { targetGuessCount: number };

const PAYLOAD_V1_WORD_LENGTH = 4;

type KotobaAtePlayRecordV1 = PlayRecord & {
  gameId: typeof KOTOBA_ATE_GAME_ID;
  payloadVersion: 1;
  payload: KotobaAtePlayRecordPayloadV1;
};

export type KotobaAtePlayRecord = PlayRecord & {
  gameId: typeof KOTOBA_ATE_GAME_ID;
  payloadVersion: typeof KOTOBA_ATE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: KotobaAtePlayRecordPayload;
};

type RecognizedKotobaAtePlayRecord =
  | KotobaAtePlayRecordV1
  | KotobaAtePlayRecord;

type CreateKotobaAtePlayRecordInput = {
  difficulty: KotobaAteDifficulty;
  problemIdentity: KotobaAteProblemIdentity;
  wordLength: number;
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
): record is RecognizedKotobaAtePlayRecord {
  if (record.gameId !== KOTOBA_ATE_GAME_ID || !isRecordObject(record.payload)) {
    return false;
  }
  const {
    difficulty,
    problemIdentity,
    wordLength,
    targetGuessCount,
    performance,
  } = record.payload;
  const hasScoreReference =
    record.payloadVersion === 1
      ? isPositiveInteger(targetGuessCount)
      : record.payloadVersion === KOTOBA_ATE_PLAY_RECORD_PAYLOAD_VERSION &&
        isPositiveInteger(wordLength);
  return (
    hasScoreReference &&
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isKotobaAteRecordedProblemIdentity(problemIdentity) &&
    isRecordedPerformance(performance)
  );
}

function readScoreInput(
  record: RecognizedKotobaAtePlayRecord,
): KotobaAtePlayScoreInput {
  const { elapsedMs, guessCount } = record.payload.performance;
  return record.payloadVersion === 1
    ? {
        elapsedMs,
        guessCount,
        targetGuessCount: record.payload.targetGuessCount,
        wordLength: PAYLOAD_V1_WORD_LENGTH,
      }
    : {
        elapsedMs,
        guessCount,
        targetGuessCount: KOTOBA_ATE_TARGET_GUESS_COUNT,
        wordLength: record.payload.wordLength,
      };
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
    record.payloadVersion !== KOTOBA_ATE_PLAY_RECORD_PAYLOAD_VERSION ||
    !isCurrentKotobaAteProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }
  const {
    difficulty,
    problemIdentity,
    wordLength,
    performance: { elapsedMs, guessCount },
  } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createKotobaAteResult({ elapsedMs, guessCount }, wordLength),
  };
}

export function createKotobaAtePlayRecord({
  difficulty,
  problemIdentity,
  wordLength,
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
      wordLength,
      performance: { elapsedMs, guessCount },
    },
  };
}

export function getKotobaAtePlayRecordScore(record: PlayRecord): number | null {
  return isKotobaAtePlayRecord(record)
    ? calculateKotobaAtePlayScore(readScoreInput(record)).total
    : null;
}

export function getKotobaAtePlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  return isKotobaAtePlayRecord(record)
    ? calculateKotobaAteTimeDeltaMs(readScoreInput(record))
    : null;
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
