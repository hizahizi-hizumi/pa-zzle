import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getChartViewBox } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { getShipRevealClip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/ship-reveal-motion";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";

type FleetPuzzleShipRevealProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  /** 決まった船のマス。左から、または上から並べる。 */
  cellIndices: readonly number[];
};

/**
 * 決まる前の姿を、決まった船の上に重ねる。切り抜きを端から狭めると、艦の姿が端から現れる。
 * 切り抜きは絵の箱に当てるので、盤面の絵と同じ大きさの1枚にする。
 */
export function FleetPuzzleShipReveal({
  view,
  cellIndices,
}: FleetPuzzleShipRevealProps) {
  const { from, to } = getShipRevealClip(view.size, cellIndices);
  return (
    <svg
      aria-hidden="true"
      data-motion="ship-reveal"
      data-clip-from={from}
      data-clip-to={to}
      viewBox={getChartViewBox(view.size)}
      className="pointer-events-none absolute inset-0 size-full opacity-0"
    >
      <FleetPuzzleShip view={view} cellIndices={cellIndices} decisionHidden />
    </svg>
  );
}
