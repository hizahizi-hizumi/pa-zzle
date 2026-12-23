import {
  applyLoopPuzzleBasicReading,
  CROSS,
  countAllMarks,
  inspectClosedLoops,
  LINE,
  type LoopPuzzleReadingMarks,
  listUnitsAround,
  UNDECIDED,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import {
  isLoopPuzzleLineEnd,
  readLoopPuzzleEarlyLoops,
} from "@/games/loop-puzzle/problem/generation/loop-reading";
import type { LoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";

/** 線の端につながり、まわりに数字の多い辺から試すと、行き詰まりが早く見える。 */
function pickBranchingEdge(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
): number {
  const { grid, clues } = board;
  let bestEdge = -1;
  let bestScore = -1;
  for (let edge = 0; edge < grid.edgeCount; edge += 1) {
    if (marks[edge] !== UNDECIDED) {
      continue;
    }
    const lineEndCount = grid.dotsByEdge[edge]!.filter((dot) =>
      isLoopPuzzleLineEnd(board, marks, dot),
    ).length;
    const clueCount = grid.sidesByEdge[edge]!.filter(
      (cell) => cell !== grid.outsideCell && clues[cell]! >= 0,
    ).length;
    const score = lineEndCount * 3 + clueCount;
    if (score > bestScore) {
      bestScore = score;
      bestEdge = edge;
    }
  }
  return bestEdge;
}

/** `marks` で決まっている辺を守る答えが、1つでもあるか。 */
export function hasLoopPuzzleSolution(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  units?: readonly number[],
): boolean {
  const current = marks.slice();
  const basic = applyLoopPuzzleBasicReading(board, current, units);
  if (basic.status !== "settled") {
    return basic.status === "solved";
  }
  const loops = readLoopPuzzleEarlyLoops(board, current);
  if (loops.status === "solved") {
    return true;
  }
  if (loops.crosses.length > 0) {
    for (const edge of loops.crosses) {
      current[edge] = CROSS;
    }
    return hasLoopPuzzleSolution(
      board,
      current,
      listUnitsAround(board, loops.crosses),
    );
  }
  if (countAllMarks(current, UNDECIDED) === 0) {
    return false;
  }
  const edge = pickBranchingEdge(board, current);
  return [LINE, CROSS].some(function tryMark(mark) {
    const assumed = current.slice();
    assumed[edge] = mark;
    const closed =
      mark === LINE ? inspectClosedLoops(board, assumed, [edge]) : "open";
    return closed === "open"
      ? hasLoopPuzzleSolution(board, assumed, board.grid.unitsByEdge[edge])
      : closed === "solved";
  });
}
