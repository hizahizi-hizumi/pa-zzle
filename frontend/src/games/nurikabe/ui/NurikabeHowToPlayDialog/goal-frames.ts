import {
  createInitialNurikabeBoard,
  type NurikabeBoard,
  parseNurikabePosition,
} from "@/games/nurikabe/puzzle/board";
import { paintNurikabeCell } from "@/games/nurikabe/puzzle/transitions";
import { listSeaWaveSteps } from "@/games/nurikabe/ui/board/clear/sea-wave";
import { goalRows } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";

const { clueGrid, board: solvedBoard } = parseNurikabePosition(goalRows);

export const goalClueGrid = clueGrid;

/** 塗った壁の隣へ広がっていくよう、左上の壁から近い順に塗る。 */
function listGoalPaintOrder(): number[] {
  const { width, height, cells } = solvedBoard;
  return listSeaWaveSteps(width, height, cells, null)
    .flatMap((step, cell) => (step === null ? [] : [{ step, cell }]))
    .sort((left, right) => left.step - right.step)
    .map(({ cell }) => cell);
}

export const goalPaintOrder: readonly number[] = listGoalPaintOrder();

export function createGoalFrame(paintedCount: number): NurikabeBoard {
  return goalPaintOrder
    .slice(0, paintedCount)
    .reduce<NurikabeBoard>(
      (board, cell) => paintNurikabeCell(clueGrid, board, cell, "sea"),
      createInitialNurikabeBoard(clueGrid),
    );
}
