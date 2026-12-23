import {
  MAKE_24_CARD_COUNT,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  type Make24Operator,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import {
  createMake24Rational,
  isSameMake24Rational,
} from "@/games/make-24/puzzle/rational";
import { MAKE_24_CARD_COLUMN_COUNT } from "@/games/make-24/ui/board/board-geometry";

export const make24OperatorKeys = {
  add: "+",
  subtract: "-",
  multiply: "*",
  divide: "/",
} as const satisfies Record<Make24Operator, string>;

export const MAKE_24_CLEAR_SELECTION_KEY = "Escape";
export const MAKE_24_UNDO_KEY = "Backspace";

export const make24ArrowKeys = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
] as const;

export type Make24ArrowKey = (typeof make24ArrowKeys)[number];

export type Make24KeyTarget =
  | { kind: "card"; index: number }
  | { kind: "operator"; index: number };

const columnCount = MAKE_24_CARD_COLUMN_COUNT;
const rowCount = MAKE_24_CARD_COUNT / columnCount;
const operatorsPerColumn = make24Operators.length / columnCount;

export function findMake24OperatorByKey(key: string): Make24Operator | null {
  return (
    make24Operators.find((operator) => make24OperatorKeys[operator] === key) ??
    null
  );
}

/** 数字のキー1打で値が決まる札の場所。その値の札が1つに決まらなければ `null` を返す。 */
export function findMake24CardByDigitKey(
  cards: Make24Cards,
  key: string,
): number | null {
  if (!/^[0-9]$/.test(key)) {
    return null;
  }
  const value = createMake24Rational(Number(key));
  const [index, another] = cards.flatMap((card, cardIndex) =>
    card && isSameMake24Rational(card.value, value) ? [cardIndex] : [],
  );
  return index === undefined || another !== undefined ? null : index;
}

export function isMake24ArrowKey(key: string): key is Make24ArrowKey {
  return make24ArrowKeys.some((arrowKey) => arrowKey === key);
}

function findCardInRow(
  cards: Make24Cards,
  row: number,
  preferredColumn: number,
): Make24KeyTarget | null {
  const columns = [preferredColumn, columnCount - 1 - preferredColumn];
  const index = columns
    .map((column) => row * columnCount + column)
    .find((candidate) => cards[candidate]);
  return index === undefined ? null : { kind: "card", index };
}

function findCardFromRow(
  cards: Make24Cards,
  startRow: number,
  step: 1 | -1,
  column: number,
): Make24KeyTarget | null {
  for (let row = startRow; row >= 0 && row < rowCount; row += step) {
    const found = findCardInRow(cards, row, column);
    if (found) {
      return found;
    }
  }
  return null;
}

/** 札の段の下に記号の段が続くものとして、札の無い場所を飛ばして隣を探す。隣が無ければ `null` を返す。 */
export function findMake24ArrowTarget(
  cards: Make24Cards,
  from: Make24KeyTarget | null,
  key: Make24ArrowKey,
): Make24KeyTarget | null {
  if (from === null) {
    return findCardFromRow(cards, 0, 1, 0);
  }
  const horizontalStep =
    key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  if (from.kind === "operator") {
    if (key === "ArrowUp") {
      return findCardFromRow(
        cards,
        rowCount - 1,
        -1,
        Math.floor(from.index / operatorsPerColumn),
      );
    }
    const index = from.index + horizontalStep;
    return horizontalStep !== 0 && index >= 0 && index < make24Operators.length
      ? { kind: "operator", index }
      : null;
  }

  const row = Math.floor(from.index / columnCount);
  const column = from.index % columnCount;
  if (horizontalStep !== 0) {
    const index = from.index + horizontalStep;
    const staysInRow = Math.floor(index / columnCount) === row;
    return staysInRow && cards[index] ? { kind: "card", index } : null;
  }
  if (key === "ArrowUp") {
    return findCardFromRow(cards, row - 1, -1, column);
  }
  return (
    findCardFromRow(cards, row + 1, 1, column) ?? {
      kind: "operator",
      index: column * operatorsPerColumn,
    }
  );
}
