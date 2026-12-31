import type {
  FleetPuzzleBoardView,
  FleetPuzzleShipCellView,
} from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleViolationOutlinesProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
};

const WHITE_EDGE_WIDTH = 0.09;

/** 白い線の外に赤い線が見える太さ。どれが余分か決まらない多すぎる船は、直す所がそのマスにある船より細くする。 */
const redEdgeWidths = {
  misplaced: 0.2,
  surplus: 0.14,
} as const satisfies Record<
  Exclude<FleetPuzzleShipCellView["violation"], null>,
  number
>;

/** 決まりに反している船の縁。濃い船に赤が沈まないよう、間に白い線を挟む。*/
export function FleetPuzzleViolationOutlines({
  view: { size, cells },
}: FleetPuzzleViolationOutlinesProps) {
  const violatedShips = cells.flatMap(({ ship }, cellIndex) =>
    ship === null || ship.violation === null
      ? []
      : [
          {
            cellIndex,
            violation: ship.violation,
            piece: getShipPiece(ship),
            center: getCellCenter(size, cellIndex),
          },
        ],
  );
  // 隣のマスの赤い線が白い線に重ならないよう、赤い線をすべて引いてから白い線を引く。
  return (
    <g className="fill-none" strokeLinejoin="round">
      {violatedShips.map(({ cellIndex, violation, piece, center }) => (
        <g
          key={cellIndex}
          data-violation-mark={violation}
          transform={`translate(${center.x} ${center.y})`}
          className="stroke-play-wrong"
          strokeWidth={redEdgeWidths[violation]}
        >
          <FleetPuzzleShipPieceShape piece={piece} part="edge" />
        </g>
      ))}
      {violatedShips.map(({ cellIndex, piece, center }) => (
        <g
          key={cellIndex}
          transform={`translate(${center.x} ${center.y})`}
          className="stroke-play-touch"
          strokeWidth={WHITE_EDGE_WIDTH}
        >
          <FleetPuzzleShipPieceShape piece={piece} part="edge" />
        </g>
      ))}
    </g>
  );
}
