import type { CSSProperties } from "react";

import type { ParkingJamBoard } from "@/games/parking-jam/puzzle/board";
import {
  PARKING_JAM_CELL,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { goalFigure } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/figure-boards";

const goalViewBox = parkingJamBoardGeometry.getViewBox(
  goalFigure.board,
  "figure",
);
const goalWidthInCells = goalViewBox.width / PARKING_JAM_CELL;
const goalHeightInCells = goalViewBox.height / PARKING_JAM_CELL;

/** ゴールの盤面と車の大きさを揃える。Tailwind が組み立てた文字列を拾えないので式は静的に書く。 */
export const parkingJamExampleCellClassName =
  "[--parking-jam-figure-cell:min(calc(min(100vw_-_32px,max(100svh_-_24rem,70vw))/6),64px)] lg:[--parking-jam-figure-cell:64px]";

const FIGURE_CELL_MAX_PX = 64;

export function getParkingJamGoalCellStyle(
  replayRowHeightPx: number,
): CSSProperties {
  return {
    "--parking-jam-figure-cell": `min(calc(min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) / ${goalWidthInCells}), calc(min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${replayRowHeightPx}px - var(--how-to-play-goal-below, 0px)) / ${goalHeightInCells}), ${FIGURE_CELL_MAX_PX}px)`,
  } as CSSProperties;
}

export function getParkingJamFigureBoxStyle(
  board: ParkingJamBoard,
): CSSProperties {
  const { width, height } = parkingJamBoardGeometry.getViewBox(board, "figure");
  return {
    width: `calc(var(--parking-jam-figure-cell) * ${width / PARKING_JAM_CELL})`,
    height: `calc(var(--parking-jam-figure-cell) * ${height / PARKING_JAM_CELL})`,
  };
}

export const _private = { goalWidthInCells };
