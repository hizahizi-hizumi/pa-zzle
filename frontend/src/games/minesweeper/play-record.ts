import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { createPlayRecordId } from "@pa-zzle/shared/records/play-record";
import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createPlayRecordDefinition,
  createPlayRecordValueReader,
} from "@/features/records/play-record-definition";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { MinesweeperDifficulty } from "@/games/minesweeper/difficulty";
import {
  createMinesweeperResult,
  type MinesweeperResult,
} from "@/games/minesweeper/play/use-minesweeper-play";
import {
  isCurrentMinesweeperProblemIdentity,
  isMinesweeperRecordedProblemIdentity,
  type MinesweeperProblemIdentity,
  type MinesweeperRecordedProblemIdentity,
} from "@/games/minesweeper/problem/problem";
import {
  calculateMinesweeperPlayScore,
  calculateMinesweeperTimeDeltaMs,
} from "@/games/minesweeper/score";
import type { MinesweeperSessionResult } from "@/games/minesweeper/session/session";

const MINESWEEPER_PLAY_RECORD_PAYLOAD_VERSION = 1;
const MINESWEEPER_GAME_ID = "minesweeper";

type MinesweeperRecordedPerformance = MinesweeperSessionResult & {
  minimumOpenCount: number;
};

type MinesweeperPlayRecordPayload = {
  difficulty: MinesweeperDifficulty;
  problemIdentity: MinesweeperRecordedProblemIdentity;
  performance: MinesweeperRecordedPerformance;
};

export type MinesweeperPlayRecord = PlayRecord & {
  gameId: typeof MINESWEEPER_GAME_ID;
  payloadVersion: typeof MINESWEEPER_PLAY_RECORD_PAYLOAD_VERSION;
  payload: MinesweeperPlayRecordPayload;
};

type CreateMinesweeperPlayRecordInput = {
  difficulty: MinesweeperDifficulty;
  problemIdentity: MinesweeperProblemIdentity;
  startedAt: number;
  completedAt: number;
  result: MinesweeperRecordedPerformance;
};

function isMinesweeperPerformance(
  value: unknown,
): value is MinesweeperRecordedPerformance {
  return (
    isRecordObject(value) &&
    isNonNegativeFiniteNumber(value.elapsedMs) &&
    isNonNegativeInteger(value.mistakeCount) &&
    isNonNegativeInteger(value.minimumOpenCount)
  );
}

export function isMinesweeperPlayRecord(
  record: PlayRecord,
): record is MinesweeperPlayRecord {
  if (
    record.gameId !== MINESWEEPER_GAME_ID ||
    record.payloadVersion !== MINESWEEPER_PLAY_RECORD_PAYLOAD_VERSION ||
    !isRecordObject(record.payload)
  ) {
    return false;
  }

  const { difficulty, problemIdentity, performance } = record.payload;
  return (
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isMinesweeperRecordedProblemIdentity(problemIdentity) &&
    isMinesweeperPerformance(performance)
  );
}

export function createMinesweeperPlayRecord({
  difficulty,
  problemIdentity,
  startedAt,
  completedAt,
  result,
}: CreateMinesweeperPlayRecordInput): MinesweeperPlayRecord {
  return {
    id: createPlayRecordId([
      MINESWEEPER_GAME_ID,
      startedAt,
      completedAt,
      problemIdentity.seed,
      problemIdentity.generationAttempt,
    ]),
    gameId: MINESWEEPER_GAME_ID,
    startedAt,
    completedAt,
    payloadVersion: MINESWEEPER_PLAY_RECORD_PAYLOAD_VERSION,
    payload: {
      difficulty,
      problemIdentity: {
        ...problemIdentity,
        conditions: { ...problemIdentity.conditions },
      },
      performance: {
        elapsedMs: result.elapsedMs,
        mistakeCount: result.mistakeCount,
        minimumOpenCount: result.minimumOpenCount,
      },
    },
  };
}

export type MinesweeperRecordedResult = {
  difficulty: MinesweeperDifficulty;
  problemIdentity: MinesweeperProblemIdentity;
  result: MinesweeperResult;
};

export function restoreMinesweeperRecordedResult(
  record: PlayRecord,
): MinesweeperRecordedResult | null {
  if (
    !isMinesweeperPlayRecord(record) ||
    !isCurrentMinesweeperProblemIdentity(record.payload.problemIdentity)
  ) {
    return null;
  }

  const { difficulty, problemIdentity, performance } = record.payload;
  return {
    difficulty,
    problemIdentity,
    result: createMinesweeperResult(
      {
        elapsedMs: performance.elapsedMs,
        mistakeCount: performance.mistakeCount,
      },
      {
        mineCount: problemIdentity.conditions.mineCount,
        minimumOpenCount: performance.minimumOpenCount,
      },
    ),
  };
}

export const getMinesweeperPlayRecordScore = createPlayRecordValueReader(
  isMinesweeperPlayRecord,
  (record) =>
    calculateMinesweeperPlayScore({
      ...record.payload.performance,
      mineCount: record.payload.problemIdentity.conditions.mineCount,
    }).total,
);

export const getMinesweeperPlayRecordTimeDelta = createPlayRecordValueReader(
  isMinesweeperPlayRecord,
  (record) => {
    const { elapsedMs, minimumOpenCount } = record.payload.performance;
    return calculateMinesweeperTimeDeltaMs({
      elapsedMs,
      minimumOpenCount,
      mineCount: record.payload.problemIdentity.conditions.mineCount,
    });
  },
);

export const minesweeperPlayRecordDefinition = createPlayRecordDefinition({
  gameId: MINESWEEPER_GAME_ID,
  isRecord: isMinesweeperPlayRecord,
  getScore: getMinesweeperPlayRecordScore,
  getTimeDelta: getMinesweeperPlayRecordTimeDelta,
  additionalMetrics: [
    {
      id: "mistake-count",
      direction: "lower",
      getValue: createPlayRecordValueReader(
        isMinesweeperPlayRecord,
        ({ payload }) => payload.performance.mistakeCount,
      ),
    },
  ],
  getClearCounts: ({ payload }) => ({
    mistakeCount: payload.performance.mistakeCount,
  }),
});
