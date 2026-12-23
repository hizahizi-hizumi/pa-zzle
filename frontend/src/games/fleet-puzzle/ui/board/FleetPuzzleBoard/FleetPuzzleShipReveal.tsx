import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  getCellCenter,
  getChartViewBox,
} from "@/games/fleet-puzzle/ui/board/board-geometry";
import { getShipRevealClip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/ship-reveal-motion";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import {
  getShipPiece,
  HULL_END_REACH,
  HULL_HALF_WIDTH,
  ROUND_HULL_RADIUS,
} from "@/games/fleet-puzzle/ui/board/ship-piece";

type DecidedShipProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  /** 決まった船のマス。左から、または上から並べる。 */
  cellIndices: readonly number[];
};

/** 広がり切った波の、船の端のマスの中心から外の縁まで。マスの縁の手前で止める。 */
const WAVE_REACH = 0.47;

/** 船の形を縦横に広げる倍率。どの向きにも、船のマスの中に収まる。 */
function getWaveScale(cellIndices: readonly number[]): string {
  const [first = 0, second] = cellIndices;
  if (second === undefined) {
    const ratio = WAVE_REACH / ROUND_HULL_RADIUS;
    return `${ratio}, ${ratio}`;
  }
  const halfSpan = (cellIndices.length - 1) / 2;
  const along = (halfSpan + WAVE_REACH) / (halfSpan + HULL_END_REACH);
  const across = WAVE_REACH / HULL_HALF_WIDTH;
  return second === first + 1 ? `${along}, ${across}` : `${across}, ${along}`;
}

/** 決まった船のまわりに広がる波。船の形を船の下で広げ、となりのマスへは出さない。 */
export function FleetPuzzleShipWave({
  view: { size, cells },
  cellIndices,
  delayMs,
}: DecidedShipProps & { delayMs: number }) {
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

/**
 * 決まる前の霧の影を、決まった船の上に重ねる。切り抜きを端から狭めると、船の姿が端から現れる。
 * 切り抜きは絵の箱に当てるので、盤面の絵と同じ大きさの1枚にする。最初から見えていたマスは、影ではなかったので重ねない。
 */
export function FleetPuzzleShipReveal({
  view: { size, cells },
  cellIndices,
}: DecidedShipProps) {
  const { from, to } = getShipRevealClip(size, cellIndices);
  const placedCells = cellIndices.filter(
    (cellIndex) => cells[cellIndex]?.given === null,
  );
  return (
    <svg
      aria-hidden="true"
      data-motion="ship-reveal"
      data-clip-from={from}
      data-clip-to={to}
      viewBox={getChartViewBox(size)}
      className="pointer-events-none absolute inset-0 size-full opacity-0"
    >
      {placedCells.map(function renderShadow(cellIndex) {
        const ship = cells[cellIndex]?.ship;
        const center = getCellCenter(size, cellIndex);
        return ship ? (
          <g key={cellIndex} transform={`translate(${center.x} ${center.y})`}>
            <g className="fill-(--sea-misty-hull)">
              <FleetPuzzleShipPieceShape
                piece={getShipPiece(ship)}
                layer="hull"
              />
            </g>
            <circle r={0.07} className="fill-(--sea-water)" />
          </g>
        ) : null;
      })}
    </svg>
  );
}
