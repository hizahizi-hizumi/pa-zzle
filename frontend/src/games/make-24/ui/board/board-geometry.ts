import type { CSSProperties } from "react";

import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/cards";
import { make24Operators } from "@/games/make-24/puzzle/operator";

/** 盤面の中の矩形。どの値も、盤面の幅を100とした長さ（cqw）で表す。 */
export type Make24BoardRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export const MAKE_24_INGOT_WIDTH = 45.5;
export const MAKE_24_INGOT_HEIGHT = 34;

const BOARD_WIDTH = 100;
const HEARTH_PADDING = 3;
const INGOT_GAP = 3;
/** 札を並べる列の数。 */
export const MAKE_24_CARD_COLUMN_COUNT = 2;

export const make24MoldRect = {
  left: HEARTH_PADDING,
  top: HEARTH_PADDING,
  width: 94,
  height: 24,
} as const satisfies Make24BoardRect;

const firstIngotTop = make24MoldRect.top + make24MoldRect.height + 3.5;

/** 地金の段を重ねた高さ。 */
function getIngotRowsHeight(cardCount: number): number {
  const rowCount = Math.ceil(cardCount / MAKE_24_CARD_COLUMN_COUNT);
  return MAKE_24_INGOT_HEIGHT * rowCount + INGOT_GAP * (rowCount - 1);
}

export function getMake24HearthRect(cardCount: number): Make24BoardRect {
  return {
    left: 0,
    top: 0,
    width: BOARD_WIDTH,
    height: firstIngotTop + getIngotRowsHeight(cardCount) + HEARTH_PADDING,
  };
}

const OPERATOR_COUNT = make24Operators.length;
const OPERATOR_GAP = 3;
const OPERATOR_WIDTH =
  (BOARD_WIDTH - OPERATOR_GAP * (OPERATOR_COUNT - 1)) / OPERATOR_COUNT;
const OPERATOR_HEIGHT = 14.5;

function getOperatorTop(cardCount: number): number {
  return getMake24HearthRect(cardCount).height + 3.5;
}

/** 記号の駒の厚み（下へ出る分）を含む、盤面の高さ。 */
export function getMake24BoardHeight(cardCount: number): number {
  return getOperatorTop(cardCount) + OPERATOR_HEIGHT + 1;
}

export const MAKE_24_BOARD_HEIGHT = getMake24BoardHeight(MAKE_24_CARD_COUNT);

export function getMake24IngotRect(cardIndex: number): Make24BoardRect {
  const column = cardIndex % MAKE_24_CARD_COLUMN_COUNT;
  const row = Math.floor(cardIndex / MAKE_24_CARD_COLUMN_COUNT);
  return {
    left: HEARTH_PADDING + column * (MAKE_24_INGOT_WIDTH + INGOT_GAP),
    top: firstIngotTop + row * (MAKE_24_INGOT_HEIGHT + INGOT_GAP),
    width: MAKE_24_INGOT_WIDTH,
    height: MAKE_24_INGOT_HEIGHT,
  };
}

export function getMake24OperatorRect(
  operatorIndex: number,
  cardCount: number,
): Make24BoardRect {
  return {
    left: operatorIndex * (OPERATOR_WIDTH + OPERATOR_GAP),
    top: getOperatorTop(cardCount),
    width: OPERATOR_WIDTH,
    height: OPERATOR_HEIGHT,
  };
}

export function getMake24RectStyle({
  left,
  top,
  width,
  height,
}: Make24BoardRect): CSSProperties {
  return {
    left: `${left}cqw`,
    top: `${top}cqw`,
    width: `${width}cqw`,
    height: `${height}cqw`,
  };
}

/** `from` の要素を `to` へ `ratio` の割合だけ寄せる移動。`from` の要素自身の大きさに対する割合で表す。 */
export function getMake24MoveTransform(
  from: Make24BoardRect,
  to: Make24BoardRect,
  ratio = 1,
): string {
  const horizontal = to.left + to.width / 2 - (from.left + from.width / 2);
  const vertical = to.top + to.height / 2 - (from.top + from.height / 2);
  return `translate(${((horizontal * ratio) / from.width) * 100}%, ${((vertical * ratio) / from.height) * 100}%)`;
}

/** 地金を置く煉瓦のまわりに見える目地の幅。 */
const BRICK_JOINT = 1;
const brickOutset = (INGOT_GAP - BRICK_JOINT) / 2;

/** 熱した目地が見える、煉瓦を敷いた範囲。 */
export function getMake24BrickAreaRect(cardCount: number): Make24BoardRect {
  const outset = brickOutset + BRICK_JOINT;
  return {
    left: HEARTH_PADDING - outset,
    top: firstIngotTop - outset,
    width: MAKE_24_INGOT_WIDTH * 2 + INGOT_GAP + outset * 2,
    height: getIngotRowsHeight(cardCount) + outset * 2,
  };
}

export function getMake24BrickRect(cardIndex: number): Make24BoardRect {
  const { left, top, width, height } = getMake24IngotRect(cardIndex);
  return {
    left: left - brickOutset,
    top: top - brickOutset,
    width: width + brickOutset * 2,
    height: height + brickOutset * 2,
  };
}
