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
import type { MagicSquareDifficulty } from "@/games/magic-square/difficulty";
import {
  createMagicSquareResult,
  type MagicSquareResult,
} from "@/games/magic-square/play/use-magic-square-play";
import {
  isCurrentMagicSquareProblemIdentity,
  isMagicSquareRecordedProblemIdentity,
  isMagicSquareSolveWorkload,
  type MagicSquareProblemIdentity,
  type MagicSquareRecordedProblemIdentity,
  type MagicSquareSolveWorkload,
  summarizeMagicSquareSeed,
} from "@/games/magic-square/problem/problem";
import {
  calculateMagicSquarePlayScore,
  calculateMagicSquareTimeDeltaMs,
} from "@/games/magic-square/score";
import type { MagicSquareSessionResult } from "@/games/magic-square/session/session";

const MAGIC_SQUARE_GAME_ID = "magic-square";
const MAGIC_SQUARE_PLAY_RECORD_PAYLOAD_VERSION = 4;

type MagicSquarePlayRecordPayload = {
  difficulty: MagicSquareDifficulty;
  problemIdentity: MagicSquareRecordedProblemIdentity;
  workload: MagicSquareSolveWorkload;
  performance: MagicSquareSessionResult;
};

export type MagicSquarePlayRecord = PlayRecord & {
  gameId: typeof MAGIC_SQUARE_GAME_ID;
  payloadVersion: typeof MAGIC_SQUARE_PLAY_RECORD_PAYLOAD_VERSION;
  payload: MagicSquarePlayRecordPayload;
};

// 前の版の記録は、作業の量に空きマスの数だけを持ち、今の基準時間の材料（盤面のマスの数と読みの量）を持たないので、記録一覧に残し、
// 旧版の作業量には今の基準時間に必要な盤面の大きさと読みの量がなく、版1・2は置き直しの数え方も異なる。
// - payloadVersion 1 の `withdrawalCount`: 同じマスでほかのマスに触れる前に直した数を、盤面の知らせを見てから直したものも含めて
//   数えなかった。
// - payloadVersion 2 の `correctionCount`: 同じマスを変えている間は最後に残った数で数え直し（元の数に戻すと減る）、列の見え方を
//   変えた最初の数を数の欄で隣り合う数へ直した1回も数えなかった。
type MagicSquareWorkloadBeforeV4 = Pick<
  MagicSquareSolveWorkload,
  "emptyCellCount"
>;

type MagicSquarePayloadBeforeV4 = Omit<
  MagicSquarePlayRecordPayload,
  "workload"
> & {
  workload: MagicSquareWorkloadBeforeV4;
};

type MagicSquarePerformanceV1 = Omit<
  MagicSquareSessionResult,
  "correctionCount"
> & {
  withdrawalCount: number;
};

type MagicSquarePlayRecordV1 = PlayRecord & {
  gameId: typeof MAGIC_SQUARE_GAME_ID;
  payloadVersion: 1;
  payload: Omit<MagicSquarePayloadBeforeV4, "performance"> & {
    performance: MagicSquarePerformanceV1;
  };
};

type MagicSquarePlayRecordV2OrV3 = PlayRecord & {
  gameId: typeof MAGIC_SQUARE_GAME_ID;
  payloadVersion: 2 | 3;
  payload: MagicSquarePayloadBeforeV4;
};

type RecognizedMagicSquarePlayRecord =
  | MagicSquarePlayRecordV1
  | MagicSquarePlayRecordV2OrV3
  | MagicSquarePlayRecord;

type CreateMagicSquarePlayRecordInput = {
  difficulty: MagicSquareDifficulty;
  problemIdentity: MagicSquareProblemIdentity;
  workload: MagicSquareSolveWorkload;
  startedAt: number;
  completedAt: number;
  result: MagicSquareSessionResult;
};

function isMagicSquarePerformance(
  value: unknown,
  payloadVersion: number,
): boolean {
  if (!isRecordObject(value)) {
    return false;
  }
  const correctionCount =
    payloadVersion === 1
      ? value.withdrawalCount
      : [2, 3, MAGIC_SQUARE_PLAY_RECORD_PAYLOAD_VERSION].includes(
            payloadVersion,
          )
        ? value.correctionCount
        : undefined;
  return (
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(correctionCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount)
  );
}

function copyPerformance({
  elapsedMs,
  correctionCount,
  undoCount,
  restartCount,
}: MagicSquareSessionResult): MagicSquareSessionResult {
  return { elapsedMs, correctionCount, undoCount, restartCount };
}

function isMagicSquareRecordedWorkload(
  value: unknown,
  payloadVersion: number,
): value is MagicSquareWorkloadBeforeV4 | MagicSquareSolveWorkload {
  return payloadVersion === MAGIC_SQUARE_PLAY_RECORD_PAYLOAD_VERSION
    ? isMagicSquareSolveWorkload(value)
    : isRecordObject(value) && isNonNegativeInteger(value.emptyCellCount);
}

function isWorkloadOfRecordedIdentity(
  workload: MagicSquareWorkloadBeforeV4 | MagicSquareSolveWorkload,
  identity: MagicSquareRecordedProblemIdentity,
): boolean {
  if (!isCurrentMagicSquareProblemIdentity(identity)) {
    return true;
  }
  const { size, givenCount } = summarizeMagicSquareSeed(identity.seed);
  const cellCount = size * size;
  return (
    workload.emptyCellCount === cellCount - givenCount &&
    (!("cellCount" in workload) || workload.cellCount === cellCount)
  );
}

function copyWorkload({
  cellCount,
  emptyCellCount,
  stuckPlaceCount,
  tier3PlaceCount,
  stuckSweepTotal,
}: MagicSquareSolveWorkload): MagicSquareSolveWorkload {
  return {
    cellCount,
    emptyCellCount,
    stuckPlaceCount,
    tier3PlaceCount,
    stuckSweepTotal,
  };
}

export function isMagicSquarePlayRecord(
  record: PlayRecord,
): record is RecognizedMagicSquarePlayRecord {
  if (
    record.gameId !== MAGIC_SQUARE_GAME_ID ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isMagicSquareRecordedProblemIdentity(problemIdentity) &&
    isMagicSquareRecordedWorkload(workload, record.payloadVersion) &&
    isWorkloadOfRecordedIdentity(workload, problemIdentity) &&
    isMagicSquarePerformance(performance, record.payloadVersion)
  );
}

function isCurrentMagicSquarePlayRecord(
  record: PlayRecord,
): record is MagicSquarePlayRecord {
  return (
    isMagicSquarePlayRecord(record) &&
    record.payloadVersion === MAGIC_SQUARE_PLAY_RECORD_PAYLOAD_VERSION
  );
}

export function createMagicSquarePlayRecord({
  difficulty,
  problemIdentity,
  workload,
  startedAt,
  completedAt,
  result,
}: CreateMagicSquarePlayRecordInput): MagicSquarePlayRecord {
  return {
    id: createPlayRecordId([
      MAGIC_SQUARE_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: MAGIC_SQUARE_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: MAGIC_SQUARE_PLAY_RECORD_PAYLOAD_VERSION,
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

export type MagicSquareRecordedResult = {
  difficulty: MagicSquareDifficulty;
  problemIdentity: MagicSquareProblemIdentity;
  result: MagicSquareResult;
};

export function restoreMagicSquareRecordedResult(
  record: PlayRecord,
): MagicSquareRecordedResult | null {
  if (
    !isCurrentMagicSquarePlayRecord(record) ||
    !isCurrentMagicSquareProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createMagicSquareResult(
      copyPerformance(performance),
      copyWorkload(workload),
    ),
  };
}

function getMagicSquarePlayRecordScore(record: PlayRecord): number | null {
  if (!isCurrentMagicSquarePlayRecord(record)) {
    return null;
  }
  const { workload, performance } = record.payload;
  return calculateMagicSquarePlayScore({ ...performance, workload }).total;
}

function getMagicSquarePlayRecordTimeDelta(record: PlayRecord): number | null {
  if (!isCurrentMagicSquarePlayRecord(record)) {
    return null;
  }
  const { workload, performance } = record.payload;
  return calculateMagicSquareTimeDeltaMs({
    elapsedMs: performance.elapsedMs,
    workload,
  });
}

export type MagicSquarePlayRecordMetricId =
  | "play-score"
  | "time-delta-ms"
  | "correction-count";

export const magicSquarePlayRecordDefinition = {
  gameId: MAGIC_SQUARE_GAME_ID,
  isRecord: isMagicSquarePlayRecord,
  getComparisonKey(record) {
    return isMagicSquarePlayRecord(record) ? record.payload.difficulty : null;
  },
  getClearPerformance(record) {
    return isMagicSquarePlayRecord(record)
      ? { elapsedMs: record.payload.performance.elapsedMs }
      : null;
  },
  personalBestMetrics: [
    {
      id: "play-score",
      direction: "higher",
      getValue: getMagicSquarePlayRecordScore,
    },
    {
      id: "time-delta-ms",
      direction: "lower",
      getValue: getMagicSquarePlayRecordTimeDelta,
    },
    {
      id: "correction-count",
      direction: "lower",
      getValue(record) {
        return isCurrentMagicSquarePlayRecord(record)
          ? record.payload.performance.correctionCount
          : null;
      },
    },
  ],
} satisfies PlayRecordDefinition<MagicSquarePlayRecordMetricId>;

export const _private = {
  getMagicSquarePlayRecordScore,
  getMagicSquarePlayRecordTimeDelta,
};
