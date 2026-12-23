import type { CSSProperties } from "react";

import type { Point } from "@/games/make-24/ui/worlds/world-c/hand-strokes";

/** 長さはすべて、盤面の幅を100とした割合（cqw と同じ）。 */
export const BOARD_HEIGHT = 123.5;
const CARDS_TOP = 28.5;
export const CELL_WIDTH = 50;
export const CELL_HEIGHT = 37.5;
export const OPERATOR_WIDTH = 24;
export const OPERATOR_HEIGHT = 16.5;
export const TARGET_Y = 10.4;

export const cellCenters: readonly Point[] = [0, 1, 2, 3].map((index) => ({
  x: CELL_WIDTH * ((index % 2) + 0.5),
  y: CARDS_TOP + CELL_HEIGHT * (Math.floor(index / 2) + 0.5),
}));

export const operatorCenters: readonly Point[] = [0, 1, 2, 3].map((index) => ({
  x: 12 + index * (76 / 3),
  y: BOARD_HEIGHT - OPERATOR_HEIGHT / 2,
}));

export const liveLoop = { halfWidth: 19, halfHeight: 14.8 } as const;

export function getCellCenter(index: number): Point {
  return cellCenters[index] ?? { x: 50, y: 60 };
}

export function toBoxStyle(
  center: Point,
  width: number,
  height: number,
): CSSProperties {
  return {
    left: `${center.x - width / 2}cqw`,
    top: `${center.y - height / 2}cqw`,
    width: `${width}cqw`,
    height: `${height}cqw`,
  };
}
