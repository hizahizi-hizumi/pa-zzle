import {
  checkVisibleContradiction,
  createInitialReadingState,
  createReadingPuzzle,
  type Deductions,
  deduceBasic,
  deduceConnectionPoints,
  deduceReach,
  ISLAND,
  isNurikabeContradiction,
  listIslandComponents,
  type ReadingPuzzle,
  type ReadingState,
  SEA,
  UNKNOWN,
} from "@/games/nurikabe/problem/generation/deductions";
import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";
import { isNurikabeSolved } from "@/games/nurikabe/puzzle/rules";

/** 答えを数えるときに調べる節点の上限。 */
const SOLUTION_SEARCH_NODE_LIMIT = 20_000;

/**
 * `limit` 個まで数えた答えの数。調べる節点の上限に届いたら `null`。
 * 段1〜3（基本・届く範囲・つながりの急所）で決まるマスを置いてから、島に隣り合う空白を海と島に分けて調べる。
 * 答えの判定は決まりの判定（`isNurikabeSolved`）で行い、読むモデルの結論を答えの根拠にしない。
 */
export function countNurikabeSolutions(
  problem: NurikabeProblem,
  limit = 2,
): number | null {
  const puzzle = createReadingPuzzle(problem);
  let nodes = 0;
  let exhausted = false;

  function isSolution(state: ReadingState): boolean {
    return isNurikabeSolved(problem, {
      width: problem.width,
      height: problem.height,
      cells: Array.from(state, (mark) => (mark === SEA ? "sea" : "island")),
    });
  }

  function search(state: ReadingState): number {
    nodes += 1;
    if (nodes > SOLUTION_SEARCH_NODE_LIMIT) {
      exhausted = true;
      return 0;
    }
    try {
      propagate(puzzle, state);
    } catch (error) {
      if (!isNurikabeContradiction(error)) throw error;
      return 0;
    }
    const unknownCells: number[] = [];
    for (let cell = 0; cell < state.length; cell += 1) {
      if (state[cell] === UNKNOWN) unknownCells.push(cell);
    }
    if (unknownCells.length === 0) {
      return isSolution(state) ? 1 : 0;
    }
    const branchCell =
      unknownCells.find((cell) =>
        puzzle.grid.neighbors[cell]!.some(
          (neighbor) => state[neighbor] === ISLAND,
        ),
      ) ?? unknownCells[0]!;
    let total = 0;
    for (const mark of [SEA, ISLAND] as const) {
      const branch = state.slice();
      branch[branchCell] = mark;
      total += search(branch);
      if (total >= limit || exhausted) {
        return total;
      }
    }
    return total;
  }

  const count = search(createInitialReadingState(puzzle));
  return exhausted ? null : Math.min(count, limit);
}

/** 段1〜3を、決まらなくなるまで当てる。矛盾が見えたら投げる。 */
function propagate(puzzle: ReadingPuzzle, state: ReadingState): void {
  for (;;) {
    const components = listIslandComponents(puzzle, state);
    checkVisibleContradiction(puzzle, state, components);
    let found: Deductions | null = null;
    for (const deduce of [deduceBasic, deduceReach, deduceConnectionPoints]) {
      const deductions = deduce(puzzle, state, components);
      for (const cell of deductions.keys()) {
        if (state[cell] !== UNKNOWN) deductions.delete(cell);
      }
      if (deductions.size > 0) {
        found = deductions;
        break;
      }
    }
    if (found === null) {
      return;
    }
    for (const [cell, mark] of found) {
      state[cell] = mark;
    }
  }
}
