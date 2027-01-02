import type { CSSProperties } from "react";

import { getPlaySceneAttributes } from "@/components/play-scene";
import type { TangramBoard } from "@/games/tangram/puzzle/board";
import {
  measureBoardSize,
  type ScaledLength,
} from "@/games/tangram/ui/board/board-geometry";
import { tangramGroundDesign } from "@/games/tangram/ui/tangram-ground-design";

type FigureBoard = { board: TangramBoard; handPieces: readonly number[] };

/** 例の、小さい三角形の短い辺。 */
export const tangramFigureLegClassName =
  "[--tangram-figure-leg:36px] lg:[--tangram-figure-leg:42px]";

const GOAL_LEG_MAXIMUM_PX = 44;

/** ゴールの盤面の周りに敷く、プレイ画面の背景の色の面の余白。 */
const GOAL_GROUND_PADDING_PX = 12;

function toCssLength({ legs, fixedPx }: ScaledLength): string {
  return `var(--tangram-figure-leg) * ${legs} + ${fixedPx}px`;
}

/** 図の一番外の要素に渡す。影と手元が収まる箱にし、盤をプレイ画面と同じ色で描けるようにする。 */
export function getTangramFigureBoxAttributes({
  board,
  handPieces,
}: FigureBoard) {
  const { widths, height } = measureBoardSize(board.outline, handPieces);
  const { style, ...scene } = getPlaySceneAttributes(tangramGroundDesign);
  return {
    ...scene,
    style: {
      ...style,
      width: `max(${widths.map(toCssLength).join(", ")})`,
      height: `calc(${toCssLength(height)})`,
    },
  };
}

/** ゴールの盤面を載せる面に渡す。手元のピースが、遊び方の白いページの上でも見えるよう、周りに背景を見せる。 */
export const tangramGoalGroundAttributes = {
  style: { padding: GOAL_GROUND_PADDING_PX },
};

export function getTangramGoalLegStyle(
  { board, handPieces }: FigureBoard,
  replayRowHeightPx: number,
): CSSProperties {
  const { widths, height } = measureBoardSize(board.outline, handPieces);
  const boxWidth = `min(100cqw - ${GOAL_GROUND_PADDING_PX * 2}px, var(--how-to-play-goal-board-max, 100cqw))`;
  const boxHeight = `min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${replayRowHeightPx + GOAL_GROUND_PADDING_PX * 2}px - var(--how-to-play-goal-below, 0px))`;
  const limits = [
    ...widths.map(
      ({ legs, fixedPx }) => `(${boxWidth} - ${fixedPx}px) / ${legs}`,
    ),
    `(${boxHeight} - ${height.fixedPx}px) / ${height.legs}`,
    `${GOAL_LEG_MAXIMUM_PX}px`,
  ];
  return {
    "--tangram-figure-leg": `min(${limits.join(", ")})`,
  } as CSSProperties;
}
