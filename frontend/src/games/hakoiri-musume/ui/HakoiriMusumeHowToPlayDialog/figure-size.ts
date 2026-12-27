import type { CSSProperties } from "react";

import { getPlaySceneAttributes } from "@/components/play-scene";
import {
  getBoxExtent,
  type HakoiriMusumeBoxLayout,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import { goalFigure } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";
import { hakoiriMusumeGroundDesign } from "@/games/hakoiri-musume/ui/hakoiri-musume-ground-design";

const FIGURE_CELL_MAX_PX = 64;

/** ゴールの盤面の周りに見せる地の幅。上下と左右で同じ。 */
const GOAL_GROUND_PADDING_PX = 12;

const goalExtent = getBoxExtent(goalFigure.layout);

/**
 * マス幅の CSS 変数を決めるクラス。例のマスは、ゴールの盤面のマスと同じ大きさにする。`5.44` はゴールの箱の高さ、`5.88` は横に並べる
 * 例のうち幅がいちばん広い対の、2つの箱の幅の和（どちらもマス幅を 1 とする）。`24px` はゴールの地の上下の幅。
 */
export const hakoiriMusumeFigureCellClassNames = {
  example:
    "[--hakoiri-musume-figure-cell:min(calc((min(100vw_-_32px,max(100svh_-_24rem,70vw))_-_24px)/5.44),calc((100cqw_-_2rem)/5.88),64px)] lg:[--hakoiri-musume-figure-cell:64px]",
  // 1コマの箱の幅 3.24 マスの3コマと、間の矢印2つ（言葉3文字と前後の間）の 116px を、面の幅に収める。
  flow: "[--hakoiri-musume-figure-cell:min(calc((100cqw_-_116px)/9.72),46px)]",
} as const;

export const goalGroundStyle = {
  padding: `${GOAL_GROUND_PADDING_PX}px`,
} satisfies CSSProperties;

export function getHakoiriMusumeGoalCellStyle(
  replayRowHeightPx: number,
): CSSProperties {
  const ground = `${GOAL_GROUND_PADDING_PX * 2}px`;
  return {
    "--hakoiri-musume-figure-cell": `min(calc((min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${ground}) / ${goalExtent.width}), calc((min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${replayRowHeightPx}px - var(--how-to-play-goal-below, 0px)) - ${ground}) / ${goalExtent.height}), ${FIGURE_CELL_MAX_PX}px)`,
  } as CSSProperties;
}

/** 図の一番外の要素に渡す。盤をプレイ画面と同じ色で描けるようにし、図の大きさをマス幅から決める。 */
export function getHakoiriMusumeFigureBoxAttributes(
  layout: HakoiriMusumeBoxLayout,
) {
  const { width, height } = getBoxExtent(layout);
  const { style, ...scene } = getPlaySceneAttributes(hakoiriMusumeGroundDesign);
  return {
    ...scene,
    style: {
      ...style,
      width: `calc(var(--hakoiri-musume-figure-cell) * ${width})`,
      height: `calc(var(--hakoiri-musume-figure-cell) * ${height})`,
    },
  };
}
