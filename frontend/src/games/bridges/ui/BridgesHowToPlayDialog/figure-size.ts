import type { CSSProperties } from "react";

import type { BridgesBoard } from "@/games/bridges/puzzle/board";
import { createBoardView } from "@/games/bridges/ui/board/board-geometry";

/** Tailwindは動的に組み立てたクラスを抽出できないため、下の式では値を直書きする。 */
export const BRIDGES_GOAL_VIEW_WIDTH = 7.8;

/** ゴールと例のマスを同じ物に見せるため、大きさをそろえる。 */
export const bridgesFigureCellClassName =
  "[--bridges-figure-cell:min(60px,calc((100vw-32px)/7.8),calc(max(calc(100svh-24rem),70vw)/7.8),calc((100svh-100px)/7.8))] lg:[--bridges-figure-cell:min(60px,calc((min(100vw,1280px)-752px)/7.8),calc((100dvh-300px)/7.8))]";

export const BRIDGES_GOAL_CELL_MAX_PX = 60;

export function getBridgesFigureBoxStyle(board: BridgesBoard): CSSProperties {
  const view = createBoardView(board);
  return {
    width: `calc(var(--bridges-figure-cell) * ${view.width})`,
    height: `calc(var(--bridges-figure-cell) * ${view.height})`,
  };
}
