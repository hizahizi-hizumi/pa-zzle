import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import {
  getHullHalfWidth,
  HULL_REACH,
} from "@/games/fleet-puzzle/ui/board/ship-hull";
import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleShipWaveProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  /** 決まった船のマス。左から、または上から並べる。 */
  cellIndices: readonly number[];
  delayMs: number;
};

/** 広がり切った波の、船の中心線と端のマスの中心から外の縁まで。マスの縁の手前で止める。 */
const WAVE_REACH = 0.47;

/** 船の形を縦横に広げる倍率。どの向きにも、船のマスの中に収まる。 */
function getWaveScale(cellIndices: readonly number[]): string {
  const [first = 0, second] = cellIndices;
  const halfSpan = (cellIndices.length - 1) / 2;
  const along = (halfSpan + WAVE_REACH) / (halfSpan + HULL_REACH);
  const across = WAVE_REACH / getHullHalfWidth(cellIndices.length);
  return second === undefined || second === first + 1
    ? `${along}, ${across}`
    : `${across}, ${along}`;
}

/** 決まった船のまわりに広がる波。船の形を船の下で広げ、となりのマスへは出さない。 */
export function FleetPuzzleShipWave({
  view: { size, cells },
  cellIndices,
  delayMs,
}: FleetPuzzleShipWaveProps) {
  return (
    <g
      data-motion="ship-wave"
      data-wave-scale={getWaveScale(cellIndices)}
      data-wave-delay={delayMs}
      className="origin-center fill-(--sea-glint) opacity-0 [transform-box:fill-box]"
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
  );
}
