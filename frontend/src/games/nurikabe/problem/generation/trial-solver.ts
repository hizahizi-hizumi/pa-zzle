import {
  createInitialReadingState,
  createReadingPuzzle,
  deduceBasic,
  ISLAND,
  isNurikabeContradiction,
  listIslandComponents,
  type ReadingPuzzle,
  type ReadingState,
  SEA,
  UNKNOWN,
} from "@/games/nurikabe/problem/generation/deductions";
import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";
import type {
  NurikabeBoard,
  NurikabeCell,
} from "@/games/nurikabe/puzzle/board";
import {
  findNurikabeRuleViolations,
  hasNurikabeRuleViolation,
  isNurikabeSolved,
} from "@/games/nurikabe/puzzle/rules";
import type { ProblemRandom } from "@/games/problem-seed";

/** 塗った回数の上限の、マスの数に対する倍率。 */
const PAINT_LIMIT_PER_CELL = 3;

/**
 * 試し置きで解いた結果。`paintCount` は塗った回数、`undoCount` は試し置きを戻した回数、`guessCount` は試し置きの回数。
 */
export type NurikabeTrialPlay = {
  solved: boolean;
  paintCount: number;
  undoCount: number;
  guessCount: number;
};

function toBoard({ grid }: ReadingPuzzle, state: ReadingState): NurikabeBoard {
  return {
    width: grid.width,
    height: grid.height,
    cells: Array.from(
      state,
      (mark): NurikabeCell =>
        mark === SEA ? "sea" : mark === ISLAND ? "island" : "blank",
    ),
  };
}

/**
 * 海と盤の端に閉じた、空白だけの数字の無いまとまり。どれも海になるマスで、盤面は違反として知らせないが、
 * 閉じていることは見えるので、遊ぶ人はそこを海にできる。
 */
function listClosedBlankPockets(
  { grid, clues }: ReadingPuzzle,
  state: ReadingState,
): number[] {
  const seen = new Uint8Array(grid.cellCount);
  const pockets: number[] = [];
  for (let start = 0; start < grid.cellCount; start += 1) {
    if (state[start] === SEA || seen[start]) continue;
    seen[start] = 1;
    const stack = [start];
    const cells: number[] = [];
    let blankOnly = true;
    while (stack.length > 0) {
      const cell = stack.pop()!;
      cells.push(cell);
      if (clues[cell] || state[cell] === ISLAND) blankOnly = false;
      for (const neighbor of grid.neighbors[cell]!) {
        if (state[neighbor] !== SEA && !seen[neighbor]) {
          seen[neighbor] = 1;
          stack.push(neighbor);
        }
      }
    }
    if (blankOnly) pockets.push(...cells);
  }
  return pockets;
}

/**
 * 盤面の知らせ（決まりの違反の赤）を見ながら、試し置きと戻しで解く素朴な解き方。
 * 段1（基本）で決まるマスを塗り、決まらなくなったら空白を1つ無作為に選んで無作為な状態で試し置きし、続けて段1を当てる。
 * 違反が見えたら試し置きまで戻して反対の状態にする（深さ優先）。塗った回数が上限を超えたら打ち切る。
 */
export function playNurikabeByTrial(
  problem: NurikabeProblem,
  random: ProblemRandom,
): NurikabeTrialPlay {
  const puzzle = createReadingPuzzle(problem);
  const paintLimit = PAINT_LIMIT_PER_CELL * puzzle.grid.cellCount;
  let paintCount = 0;
  let undoCount = 0;
  let guessCount = 0;

  function showsViolation(state: ReadingState): boolean {
    return hasNurikabeRuleViolation(
      findNurikabeRuleViolations(problem, toBoard(puzzle, state)),
    );
  }

  /** 段1と閉じた空白を当て続ける。違反が見えたら `false`。 */
  function paintObvious(state: ReadingState): boolean {
    for (;;) {
      if (showsViolation(state)) return false;
      const pockets = listClosedBlankPockets(puzzle, state);
      if (pockets.length > 0) {
        for (const cell of pockets) state[cell] = SEA;
        paintCount += pockets.length;
        continue;
      }
      let deductions: Map<number, number>;
      try {
        deductions = deduceBasic(
          puzzle,
          state,
          listIslandComponents(puzzle, state),
        );
      } catch (error) {
        if (!isNurikabeContradiction(error)) throw error;
        return false;
      }
      let painted = 0;
      for (const [cell, mark] of deductions) {
        if (state[cell] !== UNKNOWN) continue;
        state[cell] = mark;
        painted += 1;
      }
      if (painted === 0) return true;
      paintCount += painted;
    }
  }

  function result(solved: boolean): NurikabeTrialPlay {
    return { solved, paintCount, undoCount, guessCount };
  }

  let state = createInitialReadingState(puzzle);
  if (!paintObvious(state)) return result(false);
  const guesses: { before: ReadingState; cell: number; tried: number[] }[] = [];
  for (;;) {
    if (paintCount > paintLimit) return result(false);
    const unknownCells: number[] = [];
    for (let cell = 0; cell < state.length; cell += 1) {
      if (state[cell] === UNKNOWN) unknownCells.push(cell);
    }
    if (unknownCells.length === 0) {
      if (isNurikabeSolved(problem, toBoard(puzzle, state))) {
        return result(true);
      }
    } else {
      const cell = unknownCells[Math.floor(random() * unknownCells.length)]!;
      const mark = random() < 0.5 ? SEA : ISLAND;
      guesses.push({ before: state.slice(), cell, tried: [mark] });
      state[cell] = mark;
      paintCount += 1;
      guessCount += 1;
      if (paintObvious(state)) continue;
    }
    let resumed = false;
    while (guesses.length > 0) {
      const guess = guesses[guesses.length - 1]!;
      undoCount += 1;
      if (guess.tried.length === 1) {
        const mark = guess.tried[0] === ISLAND ? SEA : ISLAND;
        guess.tried.push(mark);
        state = guess.before.slice();
        state[guess.cell] = mark;
        paintCount += 1;
        if (paintObvious(state)) {
          resumed = true;
          break;
        }
        if (paintCount > paintLimit) return result(false);
      } else {
        guesses.pop();
      }
    }
    if (!resumed) return result(false);
  }
}
