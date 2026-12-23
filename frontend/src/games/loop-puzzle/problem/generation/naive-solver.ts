import {
  CROSS,
  countMarks,
  inspectClosedLoops,
  LINE,
  type LoopPuzzleReadingMarks,
  UNDECIDED,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import {
  closeLoopPuzzleReading,
  type LoopPuzzleReadingKind,
} from "@/games/loop-puzzle/problem/generation/human-solver";
import { isLoopPuzzleLineEnd } from "@/games/loop-puzzle/problem/generation/loop-reading";
import type { LoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/**
 * 素朴な解き方で1問を解かせた結果。
 * - `moveCount`: 線を引いた（仮置きした）回数。
 * - `undoCount`: 行き詰まって戻した回数。
 */
export type LoopPuzzleNaivePlayResult = {
  solved: boolean;
  moveCount: number;
  undoCount: number;
};

/**
 * 線を引く辺の選び方。
 * - `random`: 引ける辺から無作為。
 * - `greedy`: 線の端と、まだ線の足りない数字のそばを先にする（同点は無作為）。
 */
export type LoopPuzzleLinePolicy = "random" | "greedy";

function listEdges(
  marks: LoopPuzzleReadingMarks,
  isTarget: (edge: number) => boolean,
): number[] {
  return Array.from(marks.keys()).filter(isTarget);
}

/**
 * 読まずに線を1本ずつ引く。プレイ画面で赤くなる引き方（数字より多い線・枝分かれ）と、途中で閉じる輪は避ける。
 * 引ける辺が無くなったら、待ったで無作為に何手か戻し、最後に戻した辺をその局面では避ける。線の数の上限は `moveBudget`。
 */
export function playLoopPuzzleByDrawing(
  board: LoopPuzzleReadingBoard,
  policy: LoopPuzzleLinePolicy,
  random: ProblemRandom,
  moveBudget: number,
): LoopPuzzleNaivePlayResult {
  const { grid, clues } = board;
  const marks: LoopPuzzleReadingMarks = new Uint8Array(grid.edgeCount);
  const drawn: number[] = [];
  const avoidedByStep: Set<number>[] = [new Set()];
  let moveCount = 0;
  let undoCount = 0;

  function countLinesAround(unit: number): number {
    return countMarks(marks, grid.units[unit]!, LINE);
  }
  function listCluedCells(edge: number): number[] {
    return grid.sidesByEdge[edge]!.filter(
      (cell) => cell !== grid.outsideCell && clues[cell]! >= 0,
    );
  }
  function canDraw(edge: number): boolean {
    return (
      marks[edge] === UNDECIDED &&
      !avoidedByStep.at(-1)!.has(edge) &&
      grid.dotsByEdge[edge]!.every(
        (dot) => countMarks(marks, grid.edgesByDot[dot]!, LINE) < 2,
      ) &&
      listCluedCells(edge).every(
        (cell) => countLinesAround(cell) < clues[cell]!,
      )
    );
  }
  function scoreEdge(edge: number): number {
    const touchedDotCount = grid.dotsByEdge[edge]!.filter(
      (dot) => countMarks(marks, grid.edgesByDot[dot]!, LINE) > 0,
    ).length;
    const missingLineCount = listCluedCells(edge).reduce(
      (sum, cell) => sum + clues[cell]! - countLinesAround(cell),
      0,
    );
    return touchedDotCount * 2 + missingLineCount;
  }

  while (moveCount < moveBudget) {
    const openEdges: number[] = [];
    for (const edge of listEdges(marks, canDraw)) {
      marks[edge] = LINE;
      const loops = inspectClosedLoops(board, marks, [edge]);
      marks[edge] = UNDECIDED;
      if (loops === "solved") {
        return { solved: true, moveCount: moveCount + 1, undoCount };
      }
      if (loops === "open") {
        openEdges.push(edge);
      }
    }
    if (openEdges.length > 0) {
      const scores = openEdges.map(policy === "greedy" ? scoreEdge : () => 0);
      const bestScore = Math.max(...scores);
      const edge = pickProblemValue(
        openEdges.filter((_, index) => scores[index] === bestScore),
        random,
      );
      marks[edge] = LINE;
      drawn.push(edge);
      avoidedByStep.push(new Set());
      moveCount += 1;
      continue;
    }
    if (drawn.length === 0) {
      return { solved: false, moveCount, undoCount };
    }
    // 1手だけ戻すことが多く、たまに何手も戻す。
    let backCount = 1 + Math.floor(-Math.log(1 - random()) * 2);
    let lastEdge = -1;
    for (; backCount > 0 && drawn.length > 0; backCount -= 1) {
      lastEdge = drawn.pop()!;
      marks[lastEdge] = UNDECIDED;
      avoidedByStep.pop();
    }
    avoidedByStep.at(-1)!.add(lastEdge);
    undoCount += 1;
  }
  return { solved: false, moveCount, undoCount };
}

/**
 * `readings` の読みを使い切り、止まったら線の端から当てずっぽうに線を引いてみる。
 * 行き詰まったら最後の仮置きまで戻し、その辺を × にする。戻す回数の上限は `undoBudget`。
 * 行き詰まりを見落とさないので、人より強い。
 */
export function playLoopPuzzleByGuessing(
  board: LoopPuzzleReadingBoard,
  readings: readonly LoopPuzzleReadingKind[],
  random: ProblemRandom,
  undoBudget: number,
): LoopPuzzleNaivePlayResult {
  type Guess = { before: LoopPuzzleReadingMarks; edge: number };
  const guesses: Guess[] = [];
  let marks: LoopPuzzleReadingMarks = new Uint8Array(board.grid.edgeCount);
  let moveCount = 0;
  let undoCount = 0;

  while (undoCount <= undoBudget) {
    const result = closeLoopPuzzleReading(
      board,
      { readings, lookaheadDepth: 0 },
      marks,
    );
    if (result.status === "solved") {
      return { solved: true, moveCount, undoCount };
    }
    const undecided = listEdges(
      result.marks,
      (edge) => result.marks[edge] === UNDECIDED,
    );
    if (result.status === "stuck" && undecided.length > 0) {
      const ends = undecided.filter((edge) =>
        board.grid.dotsByEdge[edge]!.some((dot) =>
          isLoopPuzzleLineEnd(board, result.marks, dot),
        ),
      );
      const edge = pickProblemValue(ends.length > 0 ? ends : undecided, random);
      guesses.push({ before: result.marks, edge });
      moveCount += 1;
      marks = result.marks.slice();
      marks[edge] = LINE;
      const loops = inspectClosedLoops(board, marks, [edge]);
      if (loops === "solved") {
        return { solved: true, moveCount, undoCount };
      }
      if (loops === "open") {
        continue;
      }
    }
    const guess = guesses.pop();
    if (guess === undefined) {
      return { solved: false, moveCount, undoCount };
    }
    undoCount += 1;
    marks = guess.before.slice();
    marks[guess.edge] = CROSS;
  }
  return { solved: false, moveCount, undoCount };
}
