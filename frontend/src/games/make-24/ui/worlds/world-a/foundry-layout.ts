import type { CSSProperties } from "react";

/** 盤面の幅を100とした矩形。 */
export type Rect = { left: number; top: number; width: number; height: number };

export const BOARD_HEIGHT = 123.5;

const CARD_WIDTH = 48.6;
const CARD_HEIGHT = 36.6;

/** 塊の中心。間を、24の型へ上がる湯道が通る。 */
export const placeCenters = [
  { x: 24.3, y: 46.6 },
  { x: 75.7, y: 46.6 },
  { x: 24.3, y: 84.9 },
  { x: 75.7, y: 84.9 },
] as const;

export const cardRects: readonly Rect[] = placeCenters.map(({ x, y }) => ({
  left: x - CARD_WIDTH / 2,
  top: y - CARD_HEIGHT / 2,
  width: CARD_WIDTH,
  height: CARD_HEIGHT,
}));

export const OPERATOR_WIDTH = 23.4;
export const OPERATOR_HEIGHT = 16.4;

export const operatorRects: readonly Rect[] = [0, 1, 2, 3].map((index) => ({
  left: (index * (100 - OPERATOR_WIDTH)) / 3,
  top: BOARD_HEIGHT - OPERATOR_HEIGHT,
  width: OPERATOR_WIDTH,
  height: OPERATOR_HEIGHT,
}));

export function toStyle({ left, top, width, height }: Rect): CSSProperties {
  return {
    left: `${left}cqw`,
    top: `${top}cqw`,
    width: `${width}cqw`,
    height: `${height}cqw`,
  };
}

export function getPlaceShift(from: number, to: number): string {
  const start = placeCenters[from]!;
  const end = placeCenters[to]!;
  return `translate(${end.x - start.x}cqw, ${end.y - start.y}cqw)`;
}
