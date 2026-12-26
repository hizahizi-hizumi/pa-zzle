import type { CSSProperties } from "react";

import { getPlaySceneAttributes } from "@/components/play-scene";
import type { PackingPuzzleBoard } from "@/games/packing-puzzle/puzzle/board";
import { getPackingPuzzleShapeLength } from "@/games/packing-puzzle/puzzle/shape";
import {
  FIGURE_FRAME_INSET_CELLS,
  FIGURE_FRAME_TO_TRAY_GAP_CELLS,
  TRAY_SLOT_PADDING_PX,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { COOKIE_WAVE_DEPTH_CELLS } from "@/games/packing-puzzle/ui/board/cell-outline";
import { packingPuzzleGroundDesign } from "@/games/packing-puzzle/ui/packing-puzzle-ground-design";

const RIMS_CELLS = FIGURE_FRAME_INSET_CELLS * 2;

const GOAL_CELL_MAXIMUM_PX = 48;

/** 手元の1マスの、枠の1マスに対する割合。盤面部品が、手元のピースを1段に並べられるだけの高さを取る。 */
const TRAY_CELL_RATIO = 0.62;

/** ゴールの盤面の周りに敷く、プレイ画面の背景の色の面の余白。 */
const GOAL_GROUND_PADDING_PX = 12;

/** 手元の四角の余白と、盤面部品がマスの大きさを探す刻みの分の余裕。 */
const TRAY_FIXED_PX = TRAY_SLOT_PADDING_PX * 2 + 2;

/** 例の1マス。`6.82` は、横に並べる対の2つの枠（3マス幅）の幅の和。 */
export const packingPuzzleFigureCellClassName =
  "[--packing-puzzle-figure-cell:min(calc((100cqw_-_2rem)/6.82),40px)] lg:[--packing-puzzle-figure-cell:44px]";

function measureFigure({ frame, pieces }: PackingPuzzleBoard) {
  const longest = Math.max(...pieces.map(getPackingPuzzleShapeLength));
  return {
    widthCells: frame.columnCount + RIMS_CELLS,
    heightCells:
      frame.rowCount +
      RIMS_CELLS +
      FIGURE_FRAME_TO_TRAY_GAP_CELLS +
      (longest + COOKIE_WAVE_DEPTH_CELLS * 2) * TRAY_CELL_RATIO,
  };
}

/** 図の一番外の要素に渡す。枠の幅が箱の幅いっぱいになり、その下に手元が収まる箱にし、盤をプレイ画面と同じ色で描けるようにする。 */
export function getPackingPuzzleFigureBoxAttributes(board: PackingPuzzleBoard) {
  const { widthCells, heightCells } = measureFigure(board);
  const { style, ...scene } = getPlaySceneAttributes(packingPuzzleGroundDesign);
  return {
    ...scene,
    style: {
      ...style,
      width: `calc(var(--packing-puzzle-figure-cell) * ${widthCells})`,
      height: `calc(var(--packing-puzzle-figure-cell) * ${heightCells} + ${TRAY_FIXED_PX}px)`,
    },
  };
}

/** ゴールの盤面を載せる面に渡す。缶の白い底と手元のへこみの端が、遊び方の白いページの上でも見えるようにする。 */
export const packingPuzzleGoalGroundAttributes = {
  className: "rounded-lg bg-play-ground",
  style: { padding: GOAL_GROUND_PADDING_PX },
};

export function getPackingPuzzleGoalCellStyle(
  board: PackingPuzzleBoard,
  replayRowHeightPx: number,
): CSSProperties {
  const { widthCells, heightCells } = measureFigure(board);
  const width = `min(100cqw - ${GOAL_GROUND_PADDING_PX * 2}px, var(--how-to-play-goal-board-max, 100cqw))`;
  const height = `min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${replayRowHeightPx + GOAL_GROUND_PADDING_PX * 2}px - var(--how-to-play-goal-below, 0px))`;
  return {
    "--packing-puzzle-figure-cell": `min(calc(${width} / ${widthCells}), calc((${height} - ${TRAY_FIXED_PX}px) / ${heightCells}), ${GOAL_CELL_MAXIMUM_PX}px)`,
  } as CSSProperties;
}
