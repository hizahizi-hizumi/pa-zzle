import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";

export type DecidedWarship = {
  /** 舳先のある、左端か上端のマス。 */
  bowCellIndex: number;
  length: number;
  vertical: boolean;
};

/** 船のまとまりの中の、一覧の船として見つかった船。 */
export function listDecidedWarships(
  { size, cells }: Pick<FleetPuzzleBoardView, "size" | "cells">,
  cellIndices: readonly number[],
): DecidedWarship[] {
  return cellIndices.flatMap(function readFromBow(bowCellIndex) {
    const bow = cells[bowCellIndex]?.ship;
    if (!bow?.found || (bow.shape !== "left" && bow.shape !== "top")) {
      return [];
    }
    const vertical = bow.shape === "top";
    const step = vertical ? size : 1;
    const sternShape = vertical ? "bottom" : "right";
    const sternDistance = Array.from({ length: size }, (_, distance) =>
      cells.at(bowCellIndex + distance * step),
    ).findIndex((cell) => cell?.ship?.shape === sternShape);
    return [{ bowCellIndex, length: sternDistance + 1, vertical }];
  });
}
