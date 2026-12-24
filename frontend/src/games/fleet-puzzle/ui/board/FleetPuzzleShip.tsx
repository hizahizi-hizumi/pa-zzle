import type { SVGProps } from "react";

import type {
  FleetPuzzleBoardView,
  FleetPuzzleShipCellView,
} from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import {
  DECK_HALF_WIDTH,
  getShipPiece,
  HULL_HALF_WIDTH,
} from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleShipProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  cellIndices: readonly number[];
};

/** 直す所がそのマスにある船は太く縁取り、どれが余分か決まらない多すぎる船は、細い破線にとどめる。 */
const violationOutlines = {
  misplaced: { strokeWidth: 0.18 },
  surplus: { strokeWidth: 0.11, strokeDasharray: "0.13 0.1" },
} as const satisfies Record<
  Exclude<FleetPuzzleShipCellView["violation"], null>,
  SVGProps<SVGGElement>
>;

const plankRotations = { left: 0, up: 90, right: 180, down: 270 } as const;

/**
 * 続いた船のマスを1隻として描く。隣のマスと重なる縁を隠すため、縁取り・船体・甲板を、全部のマスの分ずつ順に重ねる。
 * 見つけた船と最初から見えていたマスには甲板を付け、まだ形の決まらない船は、霧の中の影として描く。
 */
export function FleetPuzzleShip({ view, cellIndices }: FleetPuzzleShipProps) {
  const pieces = cellIndices.flatMap(function createPiece(cellIndex) {
    const cell = view.cells[cellIndex];
    return cell?.ship
      ? [
          {
            cellIndex,
            piece: getShipPiece(cell.ship),
            clear: cell.ship.found || cell.given !== null,
            ...cell.ship,
            center: getCellCenter(view.size, cellIndex),
          },
        ]
      : [];
  });

  return (
    <g data-ship="">
      {pieces.map(({ cellIndex, piece, violation, center }) =>
        violation === null ? null : (
          <g
            key={cellIndex}
            data-violation-mark={violation}
            transform={`translate(${center.x} ${center.y})`}
            className="fill-none stroke-(--sea-alert)"
            {...violationOutlines[violation]}
          >
            <FleetPuzzleShipPieceShape piece={piece} layer="hull" />
          </g>
        ),
      )}
      {pieces.map(({ cellIndex, piece, clear, center }) => (
        <g
          key={cellIndex}
          transform={`translate(${center.x} ${center.y})`}
          className={clear ? "fill-(--sea-hull)" : "fill-(--sea-misty-hull)"}
        >
          <FleetPuzzleShipPieceShape piece={piece} layer="hull" />
        </g>
      ))}
      {pieces.map(({ cellIndex, piece, clear, center, connectedSides }) => (
        <g key={cellIndex} transform={`translate(${center.x} ${center.y})`}>
          {clear ? (
            <>
              <g className="fill-(--sea-deck)">
                <FleetPuzzleShipPieceShape piece={piece} layer="deck" />
              </g>
              {connectedSides.map((side) => (
                <path
                  key={side}
                  d={`M-.5 ${-DECK_HALF_WIDTH}V${DECK_HALF_WIDTH}`}
                  transform={`rotate(${plankRotations[side]})`}
                  className="stroke-(--sea-plank)"
                  strokeWidth={0.035}
                />
              ))}
              {piece.kind === "block" &&
                Object.values(plankRotations).map((rotation) => (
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
          ) : (
            <circle r={0.07} className="fill-(--sea-water)" />
          )}
        </g>
      ))}
    </g>
  );
}
