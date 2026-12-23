import {
  canReachMake24Target,
  createMake24Board,
  getMake24BoardKey,
  listMake24Moves,
  listMake24NextBoards,
  type Make24Board,
} from "@/games/make-24/problem/generation/board-search";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";
import { type ProblemRandom, shuffleProblemValues } from "@/games/problem-seed";

/**
 * - `exhaustive`: 出せる手を、でたらめな順に試す。
 * - `target-divisors`: 24の約数が多く残る手から試す（3×8 や 4×6 の形を探す）。
 */
export type Make24SweepPolicy = "exhaustive" | "target-divisors";

type Make24SweepResult = {
  combinationCount: number;
  undoCount: number;
};

function countTargetDivisors(board: Make24Board): number {
  return board.filter(
    ({ numerator, denominator }) =>
      denominator === 1 && numerator > 0 && MAKE_24_TARGET % numerator === 0,
  ).length;
}

/**
 * 途中の正誤が出ず、待ったを何度でも使える条件で、1手ずつ試して戻す解き方。
 * 残り2つからは24にできるかを見抜き、一度見た盤面は二度試さない。
 */
export function sweepMake24(
  numbers: readonly number[],
  policy: Make24SweepPolicy,
  random: ProblemRandom,
): Make24SweepResult {
  const visitedKeys = new Set<string>();
  let combinationCount = 0;
  let undoCount = 0;

  function visit(board: Make24Board): boolean {
    if (board.length === 2) {
      const isReached = canReachMake24Target(board);
      combinationCount += isReached ? 1 : 0;
      return isReached;
    }
    const nextBoards = shuffleProblemValues(
      listMake24NextBoards(board),
      random,
    );
    if (policy === "target-divisors") {
      nextBoards.sort(
        (left, right) => countTargetDivisors(right) - countTargetDivisors(left),
      );
    }
    for (const next of nextBoards) {
      const key = getMake24BoardKey(next);
      if (visitedKeys.has(key)) {
        continue;
      }
      visitedKeys.add(key);
      combinationCount += 1;
      if (visit(next)) {
        return true;
      }
      undoCount += 1;
    }
    return false;
  }

  visit(createMake24Board(numbers));
  return { combinationCount, undoCount };
}

/** 出せる手を、戻さずでたらめに選び続けて24になる確率。 */
export function measureMake24RandomPlayChance(
  numbers: readonly number[],
): number {
  function measure(board: Make24Board): number {
    if (board.length === 1) {
      return canReachMake24Target(board) ? 1 : 0;
    }
    const moves = listMake24Moves(board);
    return moves.reduce((sum, next) => sum + measure(next), 0) / moves.length;
  }

  return measure(createMake24Board(numbers));
}
