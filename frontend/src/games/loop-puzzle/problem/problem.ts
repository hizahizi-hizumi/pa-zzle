import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { countLoopPuzzleEdges } from "@/games/loop-puzzle/puzzle/grid";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** どの問題も答えは1つなので、答えの線は持たず、数字と輪の決まりを満たしたかでクリアを決める。 */
export type LoopPuzzleProblem = {
  board: LoopPuzzleBoard;
};

/** 問題集の作り方を変えて、同じ identity から別の問題ができるようになったら上げる。 */
export const LOOP_PUZZLE_GENERATOR_VERSION = "1";

export const LOOP_PUZZLE_MAXIMUM_COLUMNS = 8;
export const LOOP_PUZZLE_MAXIMUM_ROWS = 10;

/** 作るときの、輪が囲むマスの割合の目安。 */
export const loopPuzzleEnclosedRatios = [0.45, 0.55, 0.65] as const;

/** 数字を残すマスの割合の目安。数字を外していき、この割合まで減ったら止める。 */
export const loopPuzzleClueRatios = [
  0.3, 0.34, 0.37, 0.38, 0.4, 0.42, 0.44, 0.45, 0.48, 0.55,
] as const;

/**
 * 数字を外してよいかの確かめ方。外した後も、ここに挙げた読みだけで解けるときだけ外す。
 * - `clue-and-dot`: 数字と点。
 * - `clue-dot-and-loop`: 数字と点と、輪を早く閉じない読み。
 * - `corner`: 数字と点と、角の定石。
 * - `loop`: 角の定石と、輪を早く閉じない読み。
 * - `two-steps` / `four-steps`: `loop` に、2手先・4手先までの先読みを足したもの。
 */
export const loopPuzzleClueRemovalChecks = [
  "clue-and-dot",
  "clue-dot-and-loop",
  "corner",
  "loop",
  "two-steps",
  "four-steps",
] as const;

export type LoopPuzzleClueRemovalCheck =
  (typeof loopPuzzleClueRemovalChecks)[number];

/** どれも問題の難易度ではなく、候補が現れる領域を決める。 */
export type LoopPuzzleGenerationConditions = {
  columns: number;
  rows: number;
  enclosedRatio: (typeof loopPuzzleEnclosedRatios)[number];
  clueRemovalCheck: LoopPuzzleClueRemovalCheck;
  clueRatio: (typeof loopPuzzleClueRatios)[number];
};

/** `seed` は候補番号（レベル × 1,000,000 + そのレベルの流れの中の番号）の10進表記。 */
export type LoopPuzzleProblemIdentity = {
  generatorVersion: typeof LOOP_PUZZLE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: LoopPuzzleGenerationConditions;
};

export type LoopPuzzleRecordedProblemIdentity = RecordedProblemIdentity;

export type LoopPuzzleIdentifiedProblem = {
  problem: LoopPuzzleProblem;
  identity: LoopPuzzleProblemIdentity;
};

/**
 * 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使い、難易度の判定には使わない。
 * - `lineCount`: 答えの輪の線の数。
 * - `basicStallCount`: 数字と点の読みが止まり、角の定石か輪を早く閉じない読みで進めた回数。
 * - `lookaheadStallCount`: それでも止まり、1手以上先を読んで進めた回数。
 */
export type LoopPuzzleSolveWorkload = {
  lineCount: number;
  basicStallCount: number;
  lookaheadStallCount: number;
};

function isSideLength(value: unknown, maximum: number): value is number {
  return isNonNegativeInteger(value) && value >= 2 && value <= maximum;
}

export function assertLoopPuzzleProblem({ board }: LoopPuzzleProblem): void {
  if (
    !isSideLength(board.columns, LOOP_PUZZLE_MAXIMUM_COLUMNS) ||
    !isSideLength(board.rows, LOOP_PUZZLE_MAXIMUM_ROWS)
  ) {
    throw new RangeError(
      `Loop puzzle board must be from 2×2 to ${LOOP_PUZZLE_MAXIMUM_COLUMNS}×${LOOP_PUZZLE_MAXIMUM_ROWS}`,
    );
  }
  if (board.clues.length !== board.columns * board.rows) {
    throw new RangeError("Loop puzzle clues must fill the board");
  }
  if (!board.clues.some((clue) => clue !== null && clue > 0)) {
    throw new RangeError("Loop puzzle board must have a clue that needs lines");
  }
}

function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  return values.includes(value as T);
}

export function isCurrentLoopPuzzleProblemIdentity(
  value: unknown,
): value is LoopPuzzleProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }
  const { conditions } = value;
  return (
    value.generatorVersion === LOOP_PUZZLE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isSideLength(conditions.columns, LOOP_PUZZLE_MAXIMUM_COLUMNS) &&
    isSideLength(conditions.rows, LOOP_PUZZLE_MAXIMUM_ROWS) &&
    isOneOf(loopPuzzleEnclosedRatios, conditions.enclosedRatio) &&
    isOneOf(loopPuzzleClueRemovalChecks, conditions.clueRemovalCheck) &&
    isOneOf(loopPuzzleClueRatios, conditions.clueRatio)
  );
}

export function isLoopPuzzleRecordedProblemIdentity(
  value: unknown,
): value is LoopPuzzleRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentLoopPuzzleProblemIdentity,
  });
}

/** 輪は、いちばん小さくても1つのマスを囲む。 */
const minimumLineCount = 4;

const maximumLineCount = countLoopPuzzleEdges({
  columns: LOOP_PUZZLE_MAXIMUM_COLUMNS,
  rows: LOOP_PUZZLE_MAXIMUM_ROWS,
});

export function isLoopPuzzleSolveWorkload(
  value: unknown,
): value is LoopPuzzleSolveWorkload {
  return (
    isRecordObject(value) &&
    isNonNegativeInteger(value.lineCount) &&
    value.lineCount >= minimumLineCount &&
    value.lineCount <= maximumLineCount &&
    isNonNegativeInteger(value.basicStallCount) &&
    isNonNegativeInteger(value.lookaheadStallCount)
  );
}
