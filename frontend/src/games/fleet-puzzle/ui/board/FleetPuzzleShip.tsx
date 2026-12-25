import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleGunTurret } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/FleetPuzzleGunTurret";
import { FleetPuzzleWarshipFittings } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/FleetPuzzleWarshipFittings";
import { readWarship } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/warship";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import { HULL_HALF_WIDTH } from "@/games/fleet-puzzle/ui/board/ship-hull";
import {
  getShipPiece,
  type ShipPiece,
} from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleShipProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  /** 1隻のマス。左上から並べる。 */
  cellIndices: readonly number[];
};

const BLOCK_HATCH_HALF_WIDTH = 0.12;
const blockTickRotations = [0, 90, 180, 270] as const;

function renderPieceFittings(piece: ShipPiece) {
  switch (piece.kind) {
    case "bow":
      return (
        <g transform={`rotate(${piece.rotation})`}>
          <FleetPuzzleGunTurret position={0.16} facing="bow" />
        </g>
      );
    case "stern":
      return (
        <g transform={`rotate(${piece.rotation})`}>
          <FleetPuzzleGunTurret position={-0.12} facing="stern" />
        </g>
      );
    case "gunboat":
      return <FleetPuzzleWarshipFittings length={1} />;
    case "block":
      return (
        <>
          <rect
            x={-BLOCK_HATCH_HALF_WIDTH}
            y={-BLOCK_HATCH_HALF_WIDTH}
            width={BLOCK_HATCH_HALF_WIDTH * 2}
            height={BLOCK_HATCH_HALF_WIDTH * 2}
            rx={0.05}
            className="fill-(--sea-plank)"
          />
          {blockTickRotations.map((rotation) => (
            <path
              key={rotation}
              d={`M${-HULL_HALF_WIDTH - 0.1} -.12V.12`}
              transform={`rotate(${rotation})`}
              className="stroke-(--sea-hull)"
              strokeWidth={0.05}
              strokeLinecap="round"
            />
          ))}
        </>
      );
    default:
      return null;
  }
}

/**
 * 続いた船のマスを1隻として描く。隣のマスと重なる縁を隠すため、船体・甲板を、全部のマスの分ずつ順に重ねる。
 * 艦の種類が分かる物は、両端のそろった船にだけ載せる。
 */
export function FleetPuzzleShip({ view, cellIndices }: FleetPuzzleShipProps) {
  const pieces = cellIndices.flatMap(function createPiece(cellIndex) {
    const ship = view.cells[cellIndex]?.ship;
    const { x, y } = getCellCenter(view.size, cellIndex);
    return ship
      ? [
          {
            cellIndex,
            piece: getShipPiece(ship),
            transform: `translate(${x} ${y})`,
          },
        ]
      : [];
  });
  const warship = readWarship(view, cellIndices);
  const bowCenter = warship && getCellCenter(view.size, warship.bowCellIndex);

  return (
    <g data-ship="">
      <g className="fill-(--sea-hull)">
        {pieces.map(({ cellIndex, piece, transform }) => (
          <g key={cellIndex} transform={transform}>
            <FleetPuzzleShipPieceShape piece={piece} layer="hull" />
          </g>
        ))}
      </g>
      {pieces.map(({ cellIndex, piece, transform }) => (
        <g key={cellIndex} transform={transform}>
          <g className="fill-(--sea-deck)">
            <FleetPuzzleShipPieceShape piece={piece} layer="deck" />
          </g>
          {renderPieceFittings(piece)}
        </g>
      ))}
      {warship && bowCenter && (
        <g
          transform={`translate(${bowCenter.x} ${bowCenter.y}) rotate(${warship.vertical ? 90 : 0})`}
        >
          <FleetPuzzleWarshipFittings length={warship.length} />
        </g>
      )}
    </g>
  );
}
