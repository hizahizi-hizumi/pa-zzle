import {
  createPlayRecordId,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import {
  isNonEmptyString,
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { TsumeShogiDifficulty } from "@/games/tsume-shogi/difficulty";
import {
  createTsumeShogiResult,
  type TsumeShogiResult,
} from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import {
  copyTsumeShogiGenerationConditions,
  isCurrentTsumeShogiProblemIdentity,
  isTsumeShogiRecordedProblemIdentity,
  isTsumeShogiSolveWorkload,
  isTsumeShogiWorkloadOfIdentity,
  type TsumeShogiProblemIdentity,
  type TsumeShogiRecordedProblemIdentity,
  type TsumeShogiSolveWorkload,
} from "@/games/tsume-shogi/problem/problem";
import type { TsumeShogiProblemPoolReference } from "@/games/tsume-shogi/problem/problem-pool";
import {
  calculateTsumeShogiPlayScore,
  calculateTsumeShogiTimeDeltaMs,
} from "@/games/tsume-shogi/score";
import type { TsumeShogiSessionResult } from "@/games/tsume-shogi/session/session";

const TSUME_SHOGI_GAME_ID = "tsume-shogi";
const TSUME_SHOGI_PLAY_RECORD_PAYLOAD_VERSION = 1;

type TsumeShogiPlayRecordPayload = {
  difficulty: TsumeShogiDifficulty;
  problemIdentity: TsumeShogiRecordedProblemIdentity;
  /**
   * 問題集を作り直すと別の問題を指すので再プレイには使わず、記録がどの問題集から出たかを後から確かめるためだけに残す。
   */
  poolReference: TsumeShogiProblemPoolReference;
  workload: TsumeShogiSolveWorkload;
  performance: TsumeShogiSessionResult;
};

export type TsumeShogiPlayRecord = PlayRecord & {
  gameId: typeof TSUME_SHOGI_GAME_ID;
  payloadVersion: typeof TSUME_SHOGI_PLAY_RECORD_PAYLOAD_VERSION;
  payload: TsumeShogiPlayRecordPayload;
};

type CreateTsumeShogiPlayRecordInput = {
  difficulty: TsumeShogiDifficulty;
  problemIdentity: TsumeShogiProblemIdentity;
  poolReference: TsumeShogiProblemPoolReference;
  workload: TsumeShogiSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: TsumeShogiSessionResult;
};

function isPoolReference(
  value: unknown,
): value is TsumeShogiProblemPoolReference {
  return (
    isRecordObject(value) &&
    isNonEmptyString(value.poolVersion) &&
    isNonEmptyString(value.problemId)
  );
}

function isTsumeShogiPerformance(
  value: unknown,
): value is TsumeShogiSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.wrongCheckCount) &&
    isNonNegativeInteger(value.refutationViewCount) &&
    isNonNegativeInteger(value.returnCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.illegalInputCount) &&
    isNonNegativeInteger(value.inputCount) &&
    value.wrongCheckCount + value.illegalInputCount <= value.inputCount &&
    value.returnCount <= value.undoCount &&
    (value.returnCount === 0 || value.wrongCheckCount > 0)
  );
}

function isWorkloadOfRecordedIdentity(
  workload: TsumeShogiSolveWorkload,
  identity: TsumeShogiRecordedProblemIdentity,
): boolean {
  return (
    !isCurrentTsumeShogiProblemIdentity(identity) ||
    isTsumeShogiWorkloadOfIdentity(workload, identity)
  );
}

export function isTsumeShogiPlayRecord(
  record: PlayRecord,
): record is TsumeShogiPlayRecord {
  if (
    record.gameId !== TSUME_SHOGI_GAME_ID ||
    record.payloadVersion !== TSUME_SHOGI_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, poolReference, workload, performance } =
    record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isTsumeShogiRecordedProblemIdentity(problemIdentity) &&
    isPoolReference(poolReference) &&
    isTsumeShogiSolveWorkload(workload) &&
    isWorkloadOfRecordedIdentity(workload, problemIdentity) &&
    isTsumeShogiPerformance(performance)
  );
}

export type TsumeShogiRecordedResult = {
  difficulty: TsumeShogiDifficulty;
  problemIdentity: TsumeShogiProblemIdentity;
  result: TsumeShogiResult;
};

export function restoreTsumeShogiRecordedResult(
  record: PlayRecord,
): TsumeShogiRecordedResult | null {
  if (
    !isTsumeShogiPlayRecord(record) ||
    !isCurrentTsumeShogiProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  // 記録に評価に使わない項目が増えても、結果へ持ち込まない。
  const sessionResult: TsumeShogiSessionResult = {
    elapsedMs: performance.elapsedMs,
    wrongCheckCount: performance.wrongCheckCount,
    refutationViewCount: performance.refutationViewCount,
    returnCount: performance.returnCount,
    undoCount: performance.undoCount,
    restartCount: performance.restartCount,
    illegalInputCount: performance.illegalInputCount,
    inputCount: performance.inputCount,
  };
  return {
    difficulty,
    problemIdentity,
    result: createTsumeShogiResult(sessionResult, workload),
  };
}

export function createTsumeShogiPlayRecord({
  difficulty,
  problemIdentity,
  poolReference,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateTsumeShogiPlayRecordInput): TsumeShogiPlayRecord {
  return {
    id: createPlayRecordId([
      TSUME_SHOGI_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: TSUME_SHOGI_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: TSUME_SHOGI_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        generatorVersion: problemIdentity.generatorVersion,
        seed: problemIdentity.seed,
        conditions: copyTsumeShogiGenerationConditions(
          problemIdentity.conditions,
        ),
      },
      poolReference: {
        poolVersion: poolReference.poolVersion,
        problemId: poolReference.problemId,
      },
      workload: {
        plies: workload.plies,
        rootChecks: workload.rootChecks,
        plausibleWrong: workload.plausibleWrong,
        deepDecoyCount: workload.deepDecoyCount,
      },
      performance: {
        elapsedMs: result.elapsedMs,
        wrongCheckCount: result.wrongCheckCount,
        refutationViewCount: result.refutationViewCount,
        returnCount: result.returnCount,
        undoCount: result.undoCount,
        restartCount: result.restartCount,
        illegalInputCount: result.illegalInputCount,
        inputCount: result.inputCount,
      },
    },
  };
}

export function getTsumeShogiPlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isTsumeShogiPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateTsumeShogiPlayScore({
    elapsedMs: performance.elapsedMs,
    wrongCheckCount: performance.wrongCheckCount,
    workload,
  }).total;
}

export function getTsumeShogiPlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isTsumeShogiPlayRecord(record)) {
    return null;
  }

  const { workload, performance } = record.payload;
  return calculateTsumeShogiTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export function getTsumeShogiPlayRecordWrongCheckCount(
  record: PlayRecord,
): number | null {
  return isTsumeShogiPlayRecord(record)
    ? record.payload.performance.wrongCheckCount
    : null;
}

export type TsumeShogiPlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "wrong-check-count";

export const tsumeShogiPlayRecordDefinition = {
  gameId: TSUME_SHOGI_GAME_ID,
  isRecord: isTsumeShogiPlayRecord,
  getComparisonKey(record) {
    return isTsumeShogiPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    if (!isTsumeShogiPlayRecord(record)) {
      return null;
    }
    const { elapsedMs, wrongCheckCount } = record.payload.performance;
    return { elapsedMs, mistakeCount: wrongCheckCount };
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getTsumeShogiPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getTsumeShogiPlayRecordTimeDelta,
    },
    {
      id: "wrong-check-count",
      direction: "lower",
      getValue: getTsumeShogiPlayRecordWrongCheckCount,
    },
  ],
} satisfies PlayRecordDefinition<TsumeShogiPlayRecordMetricId>;
