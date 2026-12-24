import {
  createPlayRecordId,
  type PlayRecord,
} from "@/features/records/play-record";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  createMake24Result,
  type Make24Result,
} from "@/games/make-24/play/use-make-24-play";
import {
  createMake24ProblemIdentity,
  isCurrentMake24ProblemIdentity,
  isMake24RecordedProblemIdentity,
  isMake24SolveWorkload,
  type Make24ProblemIdentity,
  type Make24RecordedProblemIdentity,
  type Make24SolveWorkload,
} from "@/games/make-24/problem/problem";
import {
  evaluateMake24Expression,
  isMake24Expression,
  listMake24ExpressionNumbers,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";
import { isMake24TargetValue } from "@/games/make-24/puzzle/rules";
import {
  calculateMake24PlayScore,
  calculateMake24TimeDeltaMs,
} from "@/games/make-24/score";
import {
  MAKE_24_COMBINATION_COUNT_TO_CLEAR,
  type Make24SessionResult,
} from "@/games/make-24/session/session";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

const MAKE_24_GAME_ID = "make-24";
const MAKE_24_PLAY_RECORD_PAYLOAD_VERSION = 1;

type Make24PlayRecordPayload = {
  difficulty: Make24Difficulty;
  problemIdentity: Make24RecordedProblemIdentity;
  workload: Make24SolveWorkload;
  performance: Make24SessionResult;
};

export type Make24PlayRecord = PlayRecord & {
  gameId: typeof MAKE_24_GAME_ID;
  payloadVersion: typeof MAKE_24_PLAY_RECORD_PAYLOAD_VERSION;
  payload: Make24PlayRecordPayload;
};

type CreateMake24PlayRecordInput = {
  difficulty: Make24Difficulty;
  problemIdentity: Make24ProblemIdentity;
  workload: Make24SolveWorkload;
  startedAt: number;
  completedAt: number;
  result: Make24SessionResult;
};

function isSolvingExpression(expression: Make24Expression): boolean {
  const value = evaluateMake24Expression(expression);
  return value !== null && isMake24TargetValue(value);
}

function isExpressionOfProblem(
  expression: Make24Expression,
  problemIdentity: Make24RecordedProblemIdentity,
): boolean {
  if (!isCurrentMake24ProblemIdentity(problemIdentity)) {
    return true;
  }
  const numbers = listMake24ExpressionNumbers(expression).sort(
    (left, right) => left - right,
  );
  return createMake24ProblemIdentity({ numbers }).seed === problemIdentity.seed;
}

function isMake24Performance(value: unknown): value is Make24SessionResult {
  return (
    isRecordObject(value) &&
    isMake24Expression(value.expression) &&
    isSolvingExpression(value.expression) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.combinationCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount) &&
    // 待ったと盤面を戻すは、どちらも1回に1手以上を戻す。
    value.undoCount + value.restartCount <=
      value.combinationCount - MAKE_24_COMBINATION_COUNT_TO_CLEAR
  );
}

export function isMake24PlayRecord(
  record: PlayRecord,
): record is Make24PlayRecord {
  if (
    record.gameId !== MAKE_24_GAME_ID ||
    record.payloadVersion !== MAKE_24_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isMake24RecordedProblemIdentity(problemIdentity) &&
    isMake24SolveWorkload(workload) &&
    isMake24Performance(performance) &&
    isExpressionOfProblem(performance.expression, problemIdentity)
  );
}

export type Make24RecordedResult = {
  difficulty: Make24Difficulty;
  problemIdentity: Make24ProblemIdentity;
  result: Make24Result;
};

export function restoreMake24RecordedResult(
  record: PlayRecord,
): Make24RecordedResult | null {
  if (
    !isMake24PlayRecord(record) ||
    !isCurrentMake24ProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createMake24Result(performance, workload),
  };
}

export function createMake24PlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateMake24PlayRecordInput): Make24PlayRecord {
  return {
    id: createPlayRecordId([
      MAKE_24_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: MAKE_24_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: MAKE_24_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: {
        formStage: workload.formStage,
        averageFirstMoveMisses: workload.averageFirstMoveMisses,
      },
      performance: {
        expression: result.expression,
        elapsedMs: result.elapsedMs,
        combinationCount: result.combinationCount,
        undoCount: result.undoCount,
        restartCount: result.restartCount,
      },
    },
  };
}

export function getMake24PlayRecordScore(record: PlayRecord): number | null {
  if (!isMake24PlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateMake24PlayScore({
    elapsedMs: performance.elapsedMs,
    workload,
  }).total;
}

export function getMake24PlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isMake24PlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateMake24TimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type Make24PlayRecordMetricId = "play-score" | "time-delta-ms";

export const make24PlayRecordDefinition = {
  gameId: MAKE_24_GAME_ID,
  isRecord: isMake24PlayRecord,
  getComparisonKey(record) {
    return isMake24PlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isMake24PlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getMake24PlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getMake24PlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<Make24PlayRecordMetricId>;
