import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleShipProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  /** 1隻のマス。左上から並べる。 */
  cellIndices: readonly number[];
};

/** 続いた船のマスを、1つの形につなげて描く。 */
export function FleetPuzzleShip({ view, cellIndices }: FleetPuzzleShipProps) {
  return (
    <g data-ship="" className="fill-(--sea-ship)">
      {cellIndices.map(function renderPiece(cellIndex) {
        const ship = view.cells[cellIndex]?.ship;
        const { x, y } = getCellCenter(view.size, cellIndex);
        return ship ? (
          <g key={cellIndex} transform={`translate(${x} ${y})`}>
            <g data-placed-mark={cellIndex}>
              <FleetPuzzleShipPieceShape piece={getShipPiece(ship)} />
            </g>
          </g>
        ) : null;
      })}
    </g>
  );
}
