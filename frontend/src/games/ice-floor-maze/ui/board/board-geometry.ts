import {
  getIceFloorMazeCellPosition,
  type IceFloorMazeBoard,
} from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";

/** 盤面の端で弾む球が切れないよう、氷の外に空ける幅。 */
export const ICE_FLOOR_MAZE_BOARD_MARGIN = 0.13;

/** 背景の斜めの塗り分けと同じ傾き。 */
export const ICE_FLOOR_MAZE_SHEEN_RUN_PER_RISE = 1 / 3;

export type IceFloorMazePoint = { x: number; y: number };

export function getIceFloorMazeCellCenter(
  board: IceFloorMazeBoard,
  cellIndex: number,
): IceFloorMazePoint {
  const { x, y } = getIceFloorMazeCellPosition(board, cellIndex);
  return { x: x + 0.5, y: y + 0.5 };
}

/** 盤面の SVG 座標は左上のマスの左上を原点とし、1マスを1単位とする。 */
export function getIceFloorMazeBoardViewBox(
  board: Pick<IceFloorMazeBoard, "width" | "height">,
): { minX: number; minY: number; width: number; height: number } {
  return {
    minX: -ICE_FLOOR_MAZE_BOARD_MARGIN,
    minY: -ICE_FLOOR_MAZE_BOARD_MARGIN,
    width: board.width + ICE_FLOOR_MAZE_BOARD_MARGIN * 2,
    height: board.height + ICE_FLOOR_MAZE_BOARD_MARGIN * 2,
  };
}

export const iceFloorMazeDirectionVectors = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<IceFloorMazeDirection, IceFloorMazePoint>;
