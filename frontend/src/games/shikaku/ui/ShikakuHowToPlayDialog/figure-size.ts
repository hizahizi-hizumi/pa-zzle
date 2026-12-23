import type { CSSProperties } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import { BOARD_RIM_PX } from "@/games/shikaku/ui/board/board-geometry";

type BoardShape = Pick<ShikakuBoard, "rows" | "columns">;

/**
 * 狭い画面では、一辺3マスの盤面を2つ横に並べて面に収める。73px は、盤面2つの左右の縁（10px が4つ）と、並べる間と、端数の余裕。
 * 広い画面では、ゴールの盤面のマスに近づける。
 */
export const shikakuExampleCellClassName =
  "[--shikaku-figure-cell:min(48px,calc((100cqw-73px)/6))] lg:[--shikaku-figure-cell:56px]";

/** 流れの2つの姿と矢印を1行に収める。114px は、盤面2つの左右の縁と、矢印の列とその両側の間。 */
export const shikakuFlowCellClassName =
  "[--shikaku-figure-cell:min(48px,calc((100cqw-114px)/6))] lg:[--shikaku-figure-cell:56px]";

/** 盤の外に出る紙と箱の縁も、図の大きさに入れる。マスの大きさは、図に付けたクラスで決める。 */
export function getShikakuFigureBoxStyle({
  rows,
  columns,
}: BoardShape): CSSProperties {
  return {
    padding: BOARD_RIM_PX,
    width: `calc(var(--shikaku-figure-cell) * ${columns} + ${BOARD_RIM_PX * 2}px)`,
    height: `calc(var(--shikaku-figure-cell) * ${rows} + ${BOARD_RIM_PX * 2}px)`,
  };
}
