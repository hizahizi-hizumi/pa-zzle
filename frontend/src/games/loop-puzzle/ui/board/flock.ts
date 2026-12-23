import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import { listLoopPuzzleCellEdges } from "@/games/loop-puzzle/puzzle/grid";
import { vary } from "@/games/loop-puzzle/ui/board/vary";

/** 同じ向きの羊が並んで、判で押したように見えないようにする。 */
export type SheepPose = "standing" | "grazing";

export type Sheep = {
  cell: number;
  pose: SheepPose;
  facesLeft: boolean;
};

/** 羊を入れる、数字の無いマスの割合。残りは草だけにして、囲いの中を空ける。 */
const SHEEP_CELL_SHARE = 0.7;
const GRAZING_SHARE = 0.45;

/** 盤の外から数えて、柵を奇数回またぐマスが輪の中。 */
function listEnclosedCells(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): number[] {
  let enclosed = false;
  return board.clues.flatMap(function enterCell(_, cell) {
    if (cell % board.columns === 0) {
      enclosed = false;
    }
    const [, , , leftEdge] = listLoopPuzzleCellEdges(board, cell);
    if (edgeStates[leftEdge] === "line") {
      enclosed = !enclosed;
    }
    return enclosed ? [cell] : [];
  });
}

/** 完成した輪の中に、数字を隠さないように羊を置く。どの盤面でも1匹は入れる。 */
export function placeFlock(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): Sheep[] {
  const enclosedCells = listEnclosedCells(board, edgeStates);
  const openCells = enclosedCells.filter((cell) => board.clues[cell] === null);
  const chosenCells = openCells.filter(
    (cell) => vary(cell, 1) < SHEEP_CELL_SHARE,
  );
  const cells =
    chosenCells.length > 0
      ? chosenCells
      : [...openCells, ...enclosedCells].slice(0, 1);
  return cells.map((cell) => ({
    cell,
    pose: vary(cell, 2) < GRAZING_SHARE ? "grazing" : "standing",
    facesLeft: vary(cell, 3) < 0.5,
  }));
}
