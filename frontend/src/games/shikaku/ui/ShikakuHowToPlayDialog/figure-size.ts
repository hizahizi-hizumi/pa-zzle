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

/** 流れのコマの、盤の外に見せる背景の幅。3つ並べてもマスを大きく保てるよう、本番の縁より狭く切る。 */
const FLOW_RIM_PX = 3;

/** 2列の盤面のコマ3つと矢印2つを1行に収める。136px は、コマの左右の縁と、矢印の列とその両側の間。 */
export const shikakuFlowCellClassName =
  "[--shikaku-figure-cell:min(48px,calc((100cqw-136px)/6))] lg:[--shikaku-figure-cell:56px]";

function getBoxStyle(
  { rows, columns }: BoardShape,
  rimPx: number,
): CSSProperties {
  return {
    padding: rimPx,
    width: `calc(var(--shikaku-figure-cell) * ${columns} + ${rimPx * 2}px)`,
    height: `calc(var(--shikaku-figure-cell) * ${rows} + ${rimPx * 2}px)`,
  };
}

/** 盤の外の、縁に置いた指を受ける所も、図の大きさに入れる。マスの大きさは、図に付けたクラスで決める。 */
export function getShikakuFigureBoxStyle(board: BoardShape): CSSProperties {
  return getBoxStyle(board, BOARD_RIM_PX);
}

export function getShikakuFlowFrameStyle(board: BoardShape): CSSProperties {
  return getBoxStyle(board, FLOW_RIM_PX);
}
