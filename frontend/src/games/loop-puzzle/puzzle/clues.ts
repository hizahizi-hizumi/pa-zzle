import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import { listLoopPuzzleCellEdges } from "@/games/loop-puzzle/puzzle/grid";

/** `settled` は、線が数字どおりになった数字。線の要らない 0 は、まわりが全部 × になるまで `open` にする。 */
export type LoopPuzzleClueState = "open" | "settled" | "over";

export function countLoopPuzzleCellLines(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  cell: number,
): number {
  return listLoopPuzzleCellEdges(board, cell).filter(
    (edge) => edgeStates[edge] === "line",
  ).length;
}

export function getLoopPuzzleClueState(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  cell: number,
): LoopPuzzleClueState | null {
  const clue = board.clues[cell] ?? null;
  if (clue === null) {
    return null;
  }

  const lineCount = countLoopPuzzleCellLines(board, edgeStates, cell);
  if (lineCount > clue) {
    return "over";
  }
  const settled =
    clue === 0
      ? listLoopPuzzleCellEdges(board, cell).every(
          (edge) => edgeStates[edge] === "cross",
        )
      : lineCount === clue;
  return settled ? "settled" : "open";
}

export function isEveryLoopPuzzleClueMatched(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): boolean {
  return board.clues.every(
    (clue, cell) =>
      clue === null ||
      countLoopPuzzleCellLines(board, edgeStates, cell) === clue,
  );
}
