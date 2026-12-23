import type {
  HowToPlayPressHintCorner,
  HowToPlayPressHintOutline,
  HowToPlayPressHintPointer,
} from "@/components/HowToPlayPressHint";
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
  outline: HowToPlayPressHintOutline;
  pointer: HowToPlayPressHintPointer;
  corner: HowToPlayPressHintCorner;
};

/** マスの一辺を 1 とした寸法。 */
const EDGE_BOX_SIDE = 0.6;
const TRACE_BOX_THICKNESS = 0.6;

/** なぞる手は始めから終わりまでを囲み、終わりの側に指を置く。 */
export function getPearlLoopHintPlacement(
  grid: PearlLoopGrid,
  hint: PearlLoopHowToPlayHint,
): PearlLoopHintPlacement {
  if (hint.kind === "press") {
    return {
      center: getEdgeCenter(grid, hint.edge),
      width: EDGE_BOX_SIDE,
      height: EDGE_BOX_SIDE,
      outline: "rounded",
      pointer: "outside-corner",
      corner: "bottom-right",
    };
  }
  const start = getCellCenter(grid, hint.from);
  const end = getCellCenter(grid, hint.to);
  return {
    center: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
    width: Math.abs(end.x - start.x) + TRACE_BOX_THICKNESS,
    height: Math.abs(end.y - start.y) + TRACE_BOX_THICKNESS,
    outline: "round",
    pointer: "outside-corner",
    corner: "bottom-right",
  };
}
