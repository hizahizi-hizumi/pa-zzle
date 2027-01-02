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
import {
  createPlayRecordDefinition,
  createPlayRecordValueReader,
} from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import {
  createTsumeReversiResult,
  type TsumeReversiResult,
} from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  isCurrentTsumeReversiProblemIdentity,
  isTsumeReversiRecordedProblemIdentity,
  type TsumeReversiProblemIdentity,
  type TsumeReversiRecordedProblemIdentity,
} from "@/games/tsume-reversi/problem/problem";
import {
  calculateTsumeReversiPlayScore,
  calculateTsumeReversiTimeDeltaMs,
  type TsumeReversiScoredWorkload,
} from "@/games/tsume-reversi/score";
import type { TsumeReversiSessionResult } from "@/games/tsume-reversi/session/session";

const TSUME_REVERSI_GAME_ID = "tsume-reversi";
const TSUME_REVERSI_PLAY_RECORD_PAYLOAD_VERSION = 1;

type TsumeReversiPlayRecordPayload = {
  difficulty: TsumeReversiDifficulty;
  problemIdentity: TsumeReversiRecordedProblemIdentity;
  workload: TsumeReversiScoredWorkload;
  performance: TsumeReversiSessionResult;
};

type TsumeReversiPlayRecord = PlayRecord & {
  gameId: typeof TSUME_REVERSI_GAME_ID;
  payloadVersion: typeof TSUME_REVERSI_PLAY_RECORD_PAYLOAD_VERSION;
  payload: TsumeReversiPlayRecordPayload;
};

type CreateTsumeReversiPlayRecordInput = {
  difficulty: TsumeReversiDifficulty;
  problemIdentity: TsumeReversiProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: TsumeReversiSessionResult & { workload: TsumeReversiScoredWorkload };
};

function isTsumeReversiScoredWorkload(
  value: unknown,
): value is TsumeReversiScoredWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.blackTurnCount) &&
    isNonNegativeInteger(value.whiteReplyCount) &&
    isPositiveInteger(value.readMoveCount)
  );
}

function isTsumeReversiPerformance(
  value: unknown,
): value is TsumeReversiSessionResult {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.wrongMoveCount) &&
    isNonNegativeInteger(value.undoCount) &&
    isNonNegativeInteger(value.restartCount)
  );
}

export function isTsumeReversiPlayRecord(
  record: PlayRecord,
): record is TsumeReversiPlayRecord {
  if (
    record.gameId !== TSUME_REVERSI_GAME_ID ||
    record.payloadVersion !== TSUME_REVERSI_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isTsumeReversiRecordedProblemIdentity(problemIdentity) &&
    isTsumeReversiScoredWorkload(workload) &&
    isTsumeReversiPerformance(performance)
  );
}

export function createTsumeReversiPlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateTsumeReversiPlayRecordInput): TsumeReversiPlayRecord {
  return {
    id: createPlayRecordId([
      TSUME_REVERSI_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
    ]),
    gameId: TSUME_REVERSI_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: TSUME_REVERSI_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      workload: { ...result.workload },
      performance: {
        elapsedMs: result.elapsedMs,
        wrongMoveCount: result.wrongMoveCount,
        undoCount: result.undoCount,
        restartCount: result.restartCount,
      },
    },
  };
}

export type TsumeReversiRecordedResult = {
  difficulty: TsumeReversiDifficulty;
  problemIdentity: TsumeReversiProblemIdentity;
  result: TsumeReversiResult;
};

export function restoreTsumeReversiRecordedResult(
  record: PlayRecord,
): TsumeReversiRecordedResult | null {
  if (
    !isTsumeReversiPlayRecord(record) ||
    !isCurrentTsumeReversiProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, workload, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createTsumeReversiResult(performance, workload),
  };
}

const getTsumeReversiPlayRecordScore = createPlayRecordValueReader(
  isTsumeReversiPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateTsumeReversiPlayScore({ ...performance, workload }).total,
);

const getTsumeReversiPlayRecordTimeDelta = createPlayRecordValueReader(
  isTsumeReversiPlayRecord,
  ({ payload: { workload, performance } }) =>
    calculateTsumeReversiTimeDeltaMs({
      elapsedMs: performance.elapsedMs,
      workload,
    }),
);

export const tsumeReversiPlayRecordDefinition = createPlayRecordDefinition({
  gameId: TSUME_REVERSI_GAME_ID,
  isRecord: isTsumeReversiPlayRecord,
  getScore: getTsumeReversiPlayRecordScore,
  getTimeDelta: getTsumeReversiPlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "wrong-move-count",
      direction: "lower",
      getValue: createPlayRecordValueReader(
        isTsumeReversiPlayRecord,
        ({ payload }) => payload.performance.wrongMoveCount,
      ),
    },
  ],
  getClearCounts: ({ payload }) => ({
    mistakeCount: payload.performance.wrongMoveCount,
  }),
});

export const _private = {
  getTsumeReversiPlayRecordScore,
  getTsumeReversiPlayRecordTimeDelta,
};
