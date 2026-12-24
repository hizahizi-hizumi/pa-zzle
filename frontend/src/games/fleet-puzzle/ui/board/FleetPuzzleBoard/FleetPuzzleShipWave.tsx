import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import { getHullExtent } from "@/games/fleet-puzzle/ui/board/ship-hull";
import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleShipWaveProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  /** 決まった船のマス。左から、または上から並べる。 */
  cellIndices: readonly number[];
  delayMs: number;
};

/** 広がり切った波の、船の中心線から外の縁まで。マスの縁の手前で止める。 */
const WAVE_HALF_WIDTH = 0.47;

/** 船の形を縦横に広げる倍率。どの向きにも、船のマスの中に収まる。 */
function getWaveScale(cellIndices: readonly number[]): string {
  const [first = 0, second] = cellIndices;
  const { bowReach, sternReach, halfWidth } = getHullExtent(cellIndices.length);
  const halfSpan = (cellIndices.length - 1) / 2;
  const halfLength = halfSpan + (bowReach + sternReach) / 2;
  // 広げる中心は船体のまん中で、舳先が長い分だけマスのまん中より舳先へ寄る。
  const maximumHalfLength = halfSpan + 0.5 - (bowReach - sternReach) / 2;
  const along = maximumHalfLength / halfLength;
  const across = WAVE_HALF_WIDTH / halfWidth;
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
