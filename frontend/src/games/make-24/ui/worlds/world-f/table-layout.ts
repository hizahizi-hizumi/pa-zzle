import type { CSSProperties } from "react";

/** 盤面の幅を100とした長さ（cqw）で表す矩形。 */
export type TableRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export const TABLE_HEIGHT = 123.5;

const PLACE_WIDTH = 48.5;
const PLACE_HEIGHT = 37;
const TARGET_HEIGHT = 28;
const PLACES_TOP = TARGET_HEIGHT + 2.5;
const CHIP_HEIGHT = 14.6;
const CHIP_WIDTH = 23;

/** 束の上に見える、下の札の端の高さ。残りがちょうど目標の枠と同じ大きさになる。 */
export const TAB_HEIGHT = PLACE_HEIGHT - TARGET_HEIGHT;

export const targetRect: TableRect = {
  left: (100 - PLACE_WIDTH) / 2,
  top: 0,
  width: PLACE_WIDTH,
  height: TARGET_HEIGHT,
};

export const placeRects: readonly TableRect[] = [0, 1, 2, 3].map((index) => ({
  left: (index % 2) * (100 - PLACE_WIDTH),
  top: PLACES_TOP + Math.floor(index / 2) * (PLACE_HEIGHT + 2),
  width: PLACE_WIDTH,
  height: PLACE_HEIGHT,
}));

export const chipRects: readonly TableRect[] = [0, 1, 2, 3].map((index) => ({
  left: (index * (100 - CHIP_WIDTH)) / 3,
  top: TABLE_HEIGHT - CHIP_HEIGHT,
  width: CHIP_WIDTH,
  height: CHIP_HEIGHT,
}));

/** 扇の要から札の真ん中までの長さと、隣の札との角度。隣から角の数とスートだけが出る開きにする。 */
const FAN_RADIUS = 70;
const FAN_STEP_DEGREES = 10;
const FAN_PIVOT_TOP = 142;

/** 使った4枚を、目標の枠の下に扇に開いたときの、左から `order` 枚目の場所と傾き。 */
export function getFanPose(order: number): {
  rect: TableRect;
  degrees: number;
} {
  const degrees = (order - 1.5) * FAN_STEP_DEGREES;
  const radians = (degrees * Math.PI) / 180;
  return {
    rect: {
      left: 50 + FAN_RADIUS * Math.sin(radians) - PLACE_WIDTH / 2,
      top: FAN_PIVOT_TOP - FAN_RADIUS * Math.cos(radians) - PLACE_HEIGHT / 2,
      width: PLACE_WIDTH,
      height: PLACE_HEIGHT,
    },
    degrees,
  };
}

/** 束の下の札の、置き場所の中での場所。右の札ほど上に重なり、左の端が1枚ずつ見える。 */
export function getTabRect(order: number, count: number): TableRect {
  const width = count <= 2 ? 27 : count === 3 ? 18.5 : 11.6;
  const inset = 0.8;
  const step =
    count === 1 ? 0 : (PLACE_WIDTH - inset * 2 - width) / (count - 1);
  return { left: inset + order * step, top: 0, width, height: 18 };
}

/** 続いた札の端が並ぶ範囲。 */
export function getTabGroupRect(
  start: number,
  length: number,
  count: number,
): TableRect {
  const first = getTabRect(start, count);
  const last = getTabRect(start + length - 1, count);
  const width = last.left + last.width - first.left;
  return { ...first, width, height: (width * PLACE_HEIGHT) / PLACE_WIDTH };
}

export function toRectStyle(rect: TableRect): CSSProperties {
  return {
    left: `${rect.left}cqw`,
    top: `${rect.top}cqw`,
    width: `${rect.width}cqw`,
    height: `${rect.height}cqw`,
  };
}

/** `from` に置いた物を、`to` にぴったり重ねる変形（`transform-origin` は真ん中）。 */
export function getFitTransform(from: TableRect, to: TableRect): string {
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 2);
  return `translate(${x}cqw, ${y}cqw) scale(${to.width / from.width})`;
}
