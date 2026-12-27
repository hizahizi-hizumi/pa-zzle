import type { CSSProperties } from "react";

import type { PearlLoopGrid } from "@/games/pearl-loop/puzzle/grid";
import { BOARD_MARGIN } from "@/games/pearl-loop/ui/board/board-geometry";

/**
 * 3マス幅の例を2つ、面の余白（左右に32px ずつ）と例どうしの間（32px）を除いた幅に並べられる大きさ。
 * Tailwind は動的に組み立てたクラスを抽出できないため、式の値を直書きする。
 */
export const pearlLoopExampleCellClassName =
  "[--pearl-loop-figure-cell:min(52px,calc((100vw-96px)/6.24))] lg:[--pearl-loop-figure-cell:60px]";

/** 広い画面では、左の列の高さから、見せ直すボタンの段とチュートリアルの入口を除いた所に収める。 */
export const pearlLoopGoalCellClassName =
  "[--pearl-loop-figure-cell:52px] lg:[--pearl-loop-figure-cell:min(80px,calc((100cqh-44px-var(--how-to-play-goal-below,0px))/4.12))]";

export function getPearlLoopFigureBoxStyle({
  columns,
  rows,
}: PearlLoopGrid): CSSProperties {
  return {
    width: `calc(var(--pearl-loop-figure-cell) * ${columns + BOARD_MARGIN * 2})`,
    height: `calc(var(--pearl-loop-figure-cell) * ${rows + BOARD_MARGIN * 2})`,
  };
}
