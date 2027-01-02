import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import {
  assertTsumeReversiProblem,
  TSUME_REVERSI_GENERATOR_VERSION,
  type TsumeReversiIdentifiedProblem,
  type TsumeReversiProblem,
  type TsumeReversiProblemIdentity,
  type TsumeReversiSolvingWork,
} from "@/games/tsume-reversi/problem/problem";
import problemPoolJson from "@/games/tsume-reversi/problem/problem-pool.json";
import {
  getTsumeReversiOccupiedCells,
  getTsumeReversiStone,
  TSUME_REVERSI_CELL_COUNT,
  type TsumeReversiBoard,
  tsumeReversiCornerCells,
} from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { countTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";

/**
 * 問題集の1問。
 * - `gameIndex`: 始めの盤が現れる対局の番号。`playTsumeReversiGame` で、その盤まで実際に打ち進められる。
 * - `encodedBoard`: 始めの盤。`parseTsumeReversiBoard` の文字列。
 * - `blackTurnCount`・`whiteReplyCount`・`readMoveCount`: `TsumeReversiSolvingWork` の値。
 */
export type TsumeReversiProblemPoolEntry = readonly [
  gameIndex: number,
  encodedBoard: string,
  blackTurnCount: number,
  whiteReplyCount: number,
  readMoveCount: number,
];

export type TsumeReversiPooledProblem = TsumeReversiIdentifiedProblem & {
  workload: TsumeReversiSolvingWork;
};

export type TsumeReversiProblemPool = {
  generatorVersion: typeof TSUME_REVERSI_GENERATOR_VERSION;
  levels: Record<
    TsumeReversiDifficulty,
    readonly TsumeReversiProblemPoolEntry[]
  >;
};

const { levels } = problemPoolJson as unknown as TsumeReversiProblemPool;

function countEmptyCells(board: TsumeReversiBoard): number {
  return (
    TSUME_REVERSI_CELL_COUNT -
    countTsumeReversiCells(getTsumeReversiOccupiedCells(board))
  );
}

export function toTsumeReversiPoolIdentity([
  ,
  encodedBoard,
]: TsumeReversiProblemPoolEntry): TsumeReversiProblemIdentity {
  return {
    generatorVersion: TSUME_REVERSI_GENERATOR_VERSION,
    seed: encodedBoard,
    conditions: {
      emptyCount: countEmptyCells(parseTsumeReversiBoard(encodedBoard)),
    },
  };
}

export function toTsumeReversiPooledProblem(
  entry: TsumeReversiProblemPoolEntry,
): TsumeReversiPooledProblem {
  const [, encodedBoard, blackTurnCount, whiteReplyCount, readMoveCount] =
    entry;
  const problem = { initialBoard: parseTsumeReversiBoard(encodedBoard) };
  assertTsumeReversiProblem(problem);
  return {
    problem,
    identity: toTsumeReversiPoolIdentity(entry),
    workload: { blackTurnCount, whiteReplyCount, readMoveCount },
  };
}

export function listTsumeReversiPoolEntries(
  difficulty: TsumeReversiDifficulty,
): readonly TsumeReversiProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toTsumeReversiPoolIdentity);

export function listTsumeReversiPoolProblemIds(
  difficulty: TsumeReversiDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findTsumeReversiPoolEntryByProblemId(
  difficulty: TsumeReversiDifficulty,
  problemId: string,
): TsumeReversiProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export type TsumeReversiProblemFeatures = {
  emptyCornerCount: number;
  whiteStoneCount: number;
};

export function readTsumeReversiProblemFeatures({
  initialBoard,
}: TsumeReversiProblem): TsumeReversiProblemFeatures {
  return {
    emptyCornerCount: tsumeReversiCornerCells.filter(
      (cellIndex) => getTsumeReversiStone(initialBoard, cellIndex) === null,
    ).length,
    whiteStoneCount: countTsumeReversiCells(initialBoard.white),
  };
}

export function findTsumeReversiPoolProblemFeatures(
  difficulty: TsumeReversiDifficulty,
  problemId: string,
): TsumeReversiProblemFeatures | null {
  const entry = findTsumeReversiPoolEntryByProblemId(difficulty, problemId);
  return entry === null
    ? null
    : readTsumeReversiProblemFeatures(
        toTsumeReversiPooledProblem(entry).problem,
      );
}

export const tsumeReversiProblemFeatureAxes = [
  {
    id: "empty-corner-count",
    getValue({ emptyCornerCount }) {
      return createCountFeatureValue(emptyCornerCount);
    },
  },
  {
    id: "white-stone-count",
    getValue({ whiteStoneCount }) {
      return createCountFeatureValue(whiteStoneCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<TsumeReversiProblemFeatures>[];

export type TsumeReversiProblemFeatureAxisId =
  (typeof tsumeReversiProblemFeatureAxes)[number]["id"];
