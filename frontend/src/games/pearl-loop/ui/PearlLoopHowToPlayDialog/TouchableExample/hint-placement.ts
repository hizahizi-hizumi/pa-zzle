import type { PearlLoopGrid } from "@/games/pearl-loop/puzzle/grid";
import {
  type BoardPoint,
  getCellCenter,
  getEdgeCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";
import type { PearlLoopHowToPlayHint } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";

export type PearlLoopHintPlacement = {
  center: BoardPoint;
  width: number;
  height: number;
};

/** マスの一辺を 1 とした寸法。 */
const EDGE_BOX_SIDE = 0.6;

/** なぞる手は、始めから終わりまでのマスを囲む。 */
export function getPearlLoopHintPlacement(
  grid: PearlLoopGrid,
  hint: PearlLoopHowToPlayHint,
): PearlLoopHintPlacement {
  if (hint.kind === "press") {
    return {
      center: getEdgeCenter(grid, hint.edge),
      width: EDGE_BOX_SIDE,
      height: EDGE_BOX_SIDE,
    };
  }
  const start = getCellCenter(grid, hint.from);
  const end = getCellCenter(grid, hint.to);
  return {
    center: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
    width: end.x - start.x + 1,
    height: 1,
  };
}
