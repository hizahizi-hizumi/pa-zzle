import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { listDecidedWarships } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/decided-warships";
import { FleetPuzzleGunTurret } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/FleetPuzzleGunTurret";
import { FleetPuzzleWarshipFittings } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/FleetPuzzleWarshipFittings";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import { HULL_HALF_WIDTH } from "@/games/fleet-puzzle/ui/board/ship-hull";
import {
  getShipPiece,
  type ShipPiece,
} from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleShipProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  cellIndices: readonly number[];
  /** 見つけた船も、1隻に決まる前の姿で描く。 */
  decisionHidden?: boolean;
};

const BLOCK_STEEL_HALF_WIDTH = 0.12;
const blockTickRotations = [0, 90, 180, 270] as const;

/** 最初から見えているマスだけからも分かる物。長さの手がかりにならないよう、どの船の端にも同じ砲塔を置く。 */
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
            x={-BLOCK_STEEL_HALF_WIDTH}
            y={-BLOCK_STEEL_HALF_WIDTH}
            width={BLOCK_STEEL_HALF_WIDTH * 2}
            height={BLOCK_STEEL_HALF_WIDTH * 2}
            rx={0.05}
            className="fill-(--sea-superstructure)"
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
 * 見つけた船と最初から見えていたマスには甲板を付け、まだ形の決まらない船は、霧の中の影として描く。
 * 長さが答えの手がかりになるので、艦の種類が分かる物は、見つけた船にだけ載せる。
 */
export function FleetPuzzleShip({
  view,
  cellIndices,
  decisionHidden = false,
}: FleetPuzzleShipProps) {
  const pieces = cellIndices.flatMap(function createPiece(cellIndex) {
    const cell = view.cells[cellIndex];
    return cell?.ship
      ? [
          {
            cellIndex,
            piece: getShipPiece(cell.ship),
            clear: cell.given !== null || (cell.ship.found && !decisionHidden),
            center: getCellCenter(view.size, cellIndex),
          },
        ]
      : [];
  });
  const warships = decisionHidden ? [] : listDecidedWarships(view, cellIndices);

  return (
    <g data-ship="">
      {pieces.map(({ cellIndex, piece, clear, center }) => (
        <g
          key={cellIndex}
          transform={`translate(${center.x} ${center.y})`}
          className={clear ? "fill-(--sea-hull)" : "fill-(--sea-misty-hull)"}
        >
          <FleetPuzzleShipPieceShape piece={piece} layer="hull" />
        </g>
      ))}
      {pieces.map(({ cellIndex, piece, clear, center }) => (
        <g
          key={cellIndex}
          data-ship-cell={cellIndex}
          transform={`translate(${center.x} ${center.y})`}
        >
          {clear ? (
            <>
              <g className="fill-(--sea-deck)">
                <FleetPuzzleShipPieceShape piece={piece} layer="deck" />
              </g>
              {renderPieceFittings(piece)}
            </>
          ) : (
            <circle r={0.07} className="fill-(--sea-water)" />
          )}
        </g>
      ))}
      {warships.map(function renderFittings({
        bowCellIndex,
        length,
        vertical,
      }) {
        const { x, y } = getCellCenter(view.size, bowCellIndex);
        return (
          <g
            key={bowCellIndex}
            transform={`translate(${x} ${y}) rotate(${vertical ? 90 : 0})`}
          >
            <FleetPuzzleWarshipFittings length={length} />
          </g>
        );
      })}
    </g>
  );
}
