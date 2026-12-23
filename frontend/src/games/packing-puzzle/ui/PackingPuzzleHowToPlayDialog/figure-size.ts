import type { CSSProperties } from "react";

import type { PackingPuzzleBoard } from "@/games/packing-puzzle/puzzle/board";
import { getPackingPuzzleShapeLength } from "@/games/packing-puzzle/puzzle/shape";
import { FRAME_RIM_CELLS } from "@/games/packing-puzzle/ui/board/board-geometry";

const RIMS_CELLS = FRAME_RIM_CELLS * 2;

const GOAL_CELL_MAXIMUM_PX = 48;

/** 手元の1マスの、枠の1マスに対する割合。盤面部品が、手元のピースを1段に並べられるだけの高さを取る。 */
const TRAY_CELL_RATIO = 0.62;

/** 枠と手元の間、天板の縁、四角の余白の和。 */
const TRAY_FIXED_PX = 38;

/** 例の1マス。`7.04` は、横に並べる対の2つの枠（3マス幅）の幅の和。 */
export const packingPuzzleFigureCellClassName =
  "[--packing-puzzle-figure-cell:min(calc((100cqw_-_2rem)/7.04),40px)] lg:[--packing-puzzle-figure-cell:44px]";

function measureFigure({ frame, pieces }: PackingPuzzleBoard) {
  const longest = Math.max(...pieces.map(getPackingPuzzleShapeLength));
  return {
    widthCells: frame.columnCount + RIMS_CELLS,
    heightCells: frame.rowCount + RIMS_CELLS + longest * TRAY_CELL_RATIO,
  };
}

/** 枠の幅が箱の幅いっぱいになり、その下に手元が収まる箱。 */
export function getPackingPuzzleFigureBoxStyle(
  board: PackingPuzzleBoard,
): CSSProperties {
  const { widthCells, heightCells } = measureFigure(board);
  return {
    width: `calc(var(--packing-puzzle-figure-cell) * ${widthCells})`,
    height: `calc(var(--packing-puzzle-figure-cell) * ${heightCells} + ${TRAY_FIXED_PX}px)`,
  };
}

export function getPackingPuzzleGoalCellStyle(
  board: PackingPuzzleBoard,
  replayRowHeightPx: number,
): CSSProperties {
  const { widthCells, heightCells } = measureFigure(board);
  const width = "min(100cqw, var(--how-to-play-goal-board-max, 100cqw))";
  const height = `min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${replayRowHeightPx}px - var(--how-to-play-goal-below, 0px))`;
  return {
    "--packing-puzzle-figure-cell": `min(calc(${width} / ${widthCells}), calc((${height} - ${TRAY_FIXED_PX}px) / ${heightCells}), ${GOAL_CELL_MAXIMUM_PX}px)`,
  } as CSSProperties;
}
