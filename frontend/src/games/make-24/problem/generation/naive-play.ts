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
 * - `exhaustive`: できる計算を、でたらめな順に試す。
 * - `target-divisors`: 24の約数が多く残る計算から試す（3×8 や 4×6 の形を探す）。
 */
export type Make24SweepPolicy = "exhaustive" | "target-divisors";

type Make24SweepResult = {
  calculationCount: number;
  discardedCount: number;
};

function countTargetDivisors(board: Make24Board): number {
  return board.filter(
    ({ numerator, denominator }) =>
      denominator === 1 && numerator > 0 && MAKE_24_TARGET % numerator === 0,
  ).length;
}

/**
 * 途中の値も正誤も出ない条件で、2つの数を1つずつ頭の中で計算し、だめなら捨てて別の計算へ移る解き方。
 * 残り2つからは24にできるかを見抜き、一度見た数の組は二度試さない。
 */
export function sweepMake24(
  numbers: readonly number[],
  policy: Make24SweepPolicy,
  random: ProblemRandom,
): Make24SweepResult {
  const visitedKeys = new Set<string>();
  let calculationCount = 0;
  let discardedCount = 0;

  function visit(board: Make24Board): boolean {
    if (board.length === 2) {
      const isReached = canReachMake24Target(board);
      calculationCount += isReached ? 1 : 0;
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
      calculationCount += 1;
      if (visit(next)) {
        return true;
      }
      discardedCount += 1;
    }
    return false;
  }

  visit(createMake24Board(numbers));
  return { calculationCount, discardedCount };
}

/** でたらめに書いた1本の式が24になる確率。 */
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
