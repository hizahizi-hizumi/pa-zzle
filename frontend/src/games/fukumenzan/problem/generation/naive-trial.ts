import { listFukumenzanSumColumns } from "@/games/fukumenzan/problem/generation/column-model";
import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";
import { type ProblemRandom, shuffleProblemValues } from "@/games/problem-seed";

export type FukumenzanNaiveTrial = {
  solved: boolean;
  placementCount: number;
  backtrackCount: number;
};

// 答えは計算して置くため、知らせを待って当て直す方法より配置回数は少ないか同じになる。
export function tryFukumenzanNaively(
  equation: FukumenzanEquation,
  random: ProblemRandom,
  placementLimit: number,
): FukumenzanNaiveTrial {
  const model = listFukumenzanSumColumns(equation);
  const { columns, leadingLetters } = model;
  const columnCount = columns.length;
  const assigned = Array.from({ length: model.letterCount }, () => -1);
  const used = Array.from({ length: 10 }, () => false);
  let placementCount = 0;
  let backtrackCount = 0;
  let stopped = false;

  function place(): boolean {
    placementCount += 1;
    if (placementCount > placementLimit) {
      stopped = true;
      return false;
    }
    return true;
  }

  function fillColumn(
    column: number,
    carry: number,
    termIndex: number,
  ): boolean {
    if (stopped) {
      return false;
    }
    if (column === columnCount) {
      return carry === 0;
    }
    const { terms, resultVariable } = columns[column]!;
    const term = terms[termIndex];
    if (term !== undefined) {
      if (assigned[term.variable]! >= 0) {
        return fillColumn(column, carry, termIndex + 1);
      }
      const candidates = shuffleProblemValues(
        Array.from({ length: 10 }, (_, digit) => digit).filter(
          (digit) =>
            !used[digit] && !(digit === 0 && leadingLetters.has(term.variable)),
        ),
        random,
      );
      for (const digit of candidates) {
        if (!place()) {
          return false;
        }
        assigned[term.variable] = digit;
        used[digit] = true;
        if (fillColumn(column, carry, termIndex + 1)) {
          return true;
        }
        used[digit] = false;
        assigned[term.variable] = -1;
        backtrackCount += 1;
        if (stopped) {
          return false;
        }
      }
      return false;
    }
    let sum = carry;
    for (const { variable, multiplicity } of terms) {
      sum += multiplicity * assigned[variable]!;
    }
    const digit = sum % 10;
    const carryOut = Math.floor(sum / 10);
    if (assigned[resultVariable]! >= 0) {
      return (
        assigned[resultVariable] === digit &&
        fillColumn(column + 1, carryOut, 0)
      );
    }
    if (used[digit] || (digit === 0 && leadingLetters.has(resultVariable))) {
      return false;
    }
    if (!place()) {
      return false;
    }
    assigned[resultVariable] = digit;
    used[digit] = true;
    if (fillColumn(column + 1, carryOut, 0)) {
      return true;
    }
    used[digit] = false;
    assigned[resultVariable] = -1;
    backtrackCount += 1;
    return false;
  }

  const solved = fillColumn(0, 0, 0);
  return { solved, placementCount, backtrackCount };
}
