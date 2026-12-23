import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import type { ShipRevealDirection } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/ship-reveal-motion";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";
import { cn } from "@/lib/utils";

type FleetPuzzleShipRevealProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  /** 決まった船のマス。左から、または上から並べる。 */
  cellIndices: readonly number[];
};

const originClassNames = {
  center: "origin-center",
  row: "origin-right",
  column: "origin-bottom",
} as const satisfies Record<ShipRevealDirection, string>;

function getRevealDirection(
  first: number,
  second: number | undefined,
): ShipRevealDirection {
  if (second === undefined) {
    return "center";
  }
  return second === first + 1 ? "row" : "column";
}

/** 決まった船のまわりに広がる波。船の下に敷き、となりのマスへは広げない。 */
export function FleetPuzzleShipWave({
  view: { size, cells },
  cellIndices,
}: FleetPuzzleShipRevealProps) {
  const [first = 0] = cellIndices;
  const last = cellIndices.at(-1) ?? first;
  const x = first % size;
  const y = Math.floor(first / size);
  const width = (last % size) - x + 1;
  const height = Math.floor(last / size) - y + 1;
  return (
    <svg
      aria-hidden="true"
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox={`${x} ${y} ${width} ${height}`}
    >
      <g
        data-motion="ship-wave"
        className="fill-none stroke-(--sea-glint) opacity-0"
      >
        {cellIndices.map(function renderWave(cellIndex) {
          const ship = cells[cellIndex]?.ship;
          const center = getCellCenter(size, cellIndex);
          return ship ? (
            <g key={cellIndex} transform={`translate(${center.x} ${center.y})`}>
              <FleetPuzzleShipPieceShape
                piece={getShipPiece(ship)}
                layer="hull"
              />
            </g>
          ) : null;
        })}
      </g>
    </svg>
  );
}

/**
 * 決まる前の霧の影を、決まった船の上に重ねる。船の端のマスから順に、続く側へ縮めて消すと、船の姿が端から現れる。
 * 最初から見えていたマスは、影ではなかったので重ねない。
 */
export function FleetPuzzleShipReveal({
  view: { size, cells },
  cellIndices,
}: FleetPuzzleShipRevealProps) {
  const [first = 0, second] = cellIndices;
  const direction = getRevealDirection(first, second);
  return cellIndices.map(function renderMistyPiece(cellIndex, order) {
    const cell = cells[cellIndex];
    if (!cell?.ship || cell.given !== null) {
      return null;
    }
    const center = getCellCenter(size, cellIndex);
    return (
      <g key={cellIndex} transform={`translate(${center.x} ${center.y})`}>
        <g
          data-motion="ship-reveal"
          data-motion-order={order}
          data-motion-count={cellIndices.length}
          data-motion-direction={direction}
          className={cn(
            "opacity-0 [transform-box:fill-box]",
            originClassNames[direction],
          )}
        >
          <g className="fill-(--sea-misty-hull)">
            <FleetPuzzleShipPieceShape
              piece={getShipPiece(cell.ship)}
              layer="hull"
            />
          </g>
          <circle r={0.07} className="fill-(--sea-water)" />
        </g>
      </g>
    );
  });
}
