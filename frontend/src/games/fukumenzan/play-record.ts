import {
  createPlayRecordId,
  type PlayRecord,
} from "@/features/records/play-record";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { FukumenzanDifficulty } from "@/games/fukumenzan/difficulty";
import {
  createFukumenzanResult,
  type FukumenzanResult,
} from "@/games/fukumenzan/play/use-fukumenzan-play";
import {
  type FukumenzanProblemIdentity,
  type FukumenzanRecordedProblemIdentity,
  isCurrentFukumenzanProblemIdentity,
  isFukumenzanRecordedProblemIdentity,
  parseFukumenzanEquation,
} from "@/games/fukumenzan/problem/problem";
import { getFukumenzanPoolSplitCount } from "@/games/fukumenzan/problem/problem-pool";
import {
  type FukumenzanWorkload,
  isFukumenzanWorkload,
  measureFukumenzanWorkload,
} from "@/games/fukumenzan/problem/workload";
import {
  calculateFukumenzanPlayScore,
  calculateFukumenzanTimeDeltaMs,
} from "@/games/fukumenzan/score";
import type { FukumenzanSessionResult } from "@/games/fukumenzan/session/session";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

const FUKUMENZAN_GAME_ID = "fukumenzan";
const FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION = 2;
/** 作業の量に場合分けの回数を持たない版。読むときは、記録のレベルの問題集の場合分けの回数で補う。 */
const FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITHOUT_SPLITS = 1;

type FukumenzanPlayRecordPayload<Workload> = {
  difficulty: FukumenzanDifficulty;
  /** 再プレイで問題集から同じ問題を引くのに使う。 */
  problemIdentity: FukumenzanRecordedProblemIdentity;
  workload: Workload;
  /** 待った・盤面を戻した回数と、札・× の操作の回数は評価に使わないが、評価規則を見直すときの材料として残す。 */
  performance: FukumenzanSessionResult;
};

type FukumenzanWorkloadWithoutSplits = Omit<FukumenzanWorkload, "splitCount">;

export type FukumenzanPlayRecord = PlayRecord & {
  gameId: typeof FUKUMENZAN_GAME_ID;
} & (
    | {
        payloadVersion: typeof FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION;
        payload: FukumenzanPlayRecordPayload<FukumenzanWorkload>;
      }
    | {
        payloadVersion: typeof FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITHOUT_SPLITS;
        payload: FukumenzanPlayRecordPayload<FukumenzanWorkloadWithoutSplits>;
      }
  );

type CreateFukumenzanPlayRecordInput = {
  difficulty: FukumenzanDifficulty;
  problemIdentity: FukumenzanProblemIdentity;
  workload: FukumenzanWorkload;
  startedAt: number;
  completedAt: number;
  result: FukumenzanSessionResult;
};

/** 待ったは盤面操作1回ぶんを取り消すので、札と × の操作の回数の合計を超えない。 */
function isFukumenzanPerformance(
  value: unknown,
): value is FukumenzanSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount) &&
    isNonNegativeInteger(value.placeCount) &&
    isNonNegativeInteger(value.returnCount) &&
    isNonNegativeInteger(value.crossToggleCount) &&
    value.undoCount <=
      value.placeCount + value.returnCount + value.crossToggleCount
  );
}

/**
 * 記録の作業の量を、記録のレベルと遊んだ問題に照らす。場合分けの回数はレベルの問題集の回数で、版1の記録はこれで補う。
 * 文字の数は、今の生成器の identity のときだけ式から数え直して照らす。
 */
function readRecordedWorkload(
  payloadVersion: number,
  difficulty: FukumenzanDifficulty,
  problemIdentity: FukumenzanRecordedProblemIdentity,
  workload: unknown,
): FukumenzanWorkload | null {
  if (!isRecordObject(workload)) {
    return null;
  }
  const splitCount = getFukumenzanPoolSplitCount(difficulty);
  const recorded =
    payloadVersion === FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITHOUT_SPLITS
      ? { ...workload, splitCount }
      : workload;
  if (!isFukumenzanWorkload(recorded) || recorded.splitCount !== splitCount) {
    return null;
  }
  if (!isCurrentFukumenzanProblemIdentity(problemIdentity)) {
    return recorded;
  }
  const measured = measureFukumenzanWorkload(
    parseFukumenzanEquation(problemIdentity.seed)!,
    splitCount,
  );
  return measured.letterCount === recorded.letterCount &&
    measured.letterCellCount === recorded.letterCellCount
    ? recorded
    : null;
}

export function isFukumenzanPlayRecord(
  record: PlayRecord,
): record is FukumenzanPlayRecord {
  if (
    record.gameId !== FUKUMENZAN_GAME_ID ||
    (record.payloadVersion !== FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION &&
      record.payloadVersion !==
        FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION_WITHOUT_SPLITS) ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  const level =
    typeof difficulty === "string"
      ? parseDifficultyLevel(difficulty)
      : undefined;
  return (
    level !== undefined &&
    isFukumenzanRecordedProblemIdentity(problemIdentity) &&
    readRecordedWorkload(
      record.payloadVersion,
      level,
      problemIdentity,
      workload,
    ) !== null &&
    isFukumenzanPerformance(performance)
  );
}

/** 版1の記録は、作業の量に記録のレベルの問題集の場合分けの回数を補って返す。 */
function getRecordedWorkload({
  payloadVersion,
  payload,
}: FukumenzanPlayRecord): FukumenzanWorkload {
  return copyWorkload(
    readRecordedWorkload(
      payloadVersion,
      payload.difficulty,
      payload.problemIdentity,
      payload.workload,
    )!,
  );
}

/** 読み戻した記録に余分な項目があっても結果へ持ち込まない。 */
function copyPerformance({
  elapsedMs,
  undoCount,
  restartCount,
  placeCount,
  returnCount,
  crossToggleCount,
}: FukumenzanSessionResult): FukumenzanSessionResult {
  return {
    elapsedMs,
    undoCount,
    restartCount,
    placeCount,
    returnCount,
    crossToggleCount,
  };
}

function copyWorkload({
  letterCount,
  letterCellCount,
  splitCount,
}: FukumenzanWorkload): FukumenzanWorkload {
  return { letterCount, letterCellCount, splitCount };
}

export type FukumenzanRecordedResult = {
  difficulty: FukumenzanDifficulty;
  problemIdentity: FukumenzanProblemIdentity;
  result: FukumenzanResult;
};

/** 今の版の記録で、今の生成器の問題のときだけ作れる。 */
export function restoreFukumenzanRecordedResult(
  record: PlayRecord,
): FukumenzanRecordedResult | null {
  if (
    !isFukumenzanPlayRecord(record) ||
    record.payloadVersion !== FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION ||
    !isCurrentFukumenzanProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createFukumenzanResult(
      copyPerformance(performance),
      getRecordedWorkload(record),
    ),
  };
}

export function createFukumenzanPlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateFukumenzanPlayRecordInput): FukumenzanPlayRecord {
  return {
    id: createPlayRecordId([
      FUKUMENZAN_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: FUKUMENZAN_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: FUKUMENZAN_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: {
          addendLengths: [...problemIdentity.conditions.addendLengths],
        },
      },
      workload: copyWorkload(workload),
      performance: copyPerformance(result),
    },
  };
}

export function getFukumenzanPlayRecordScore(
  record: PlayRecord,
): number | null {
  if (!isFukumenzanPlayRecord(record)) {
    return null;
  }

  return calculateFukumenzanPlayScore({
    elapsedMs: record.payload.performance.elapsedMs,
    workload: getRecordedWorkload(record),
  }).total;
}

export function getFukumenzanPlayRecordTimeDelta(
  record: PlayRecord,
): number | null {
  if (!isFukumenzanPlayRecord(record)) {
    return null;
  }

  return calculateFukumenzanTimeDeltaMs({
    elapsedMs: record.payload.performance.elapsedMs,
    workload: getRecordedWorkload(record),
  });
}

export type FukumenzanPlayRecordMetricId = "play-score" | "time-delta-ms";

export const fukumenzanPlayRecordDefinition = {
  gameId: FUKUMENZAN_GAME_ID,
  isRecord: isFukumenzanPlayRecord,
  getComparisonKey(record) {
    return isFukumenzanPlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isFukumenzanPlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getFukumenzanPlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getFukumenzanPlayRecordTimeDelta,
    },
  ],
} satisfies PlayRecordDefinition<FukumenzanPlayRecordMetricId>;
