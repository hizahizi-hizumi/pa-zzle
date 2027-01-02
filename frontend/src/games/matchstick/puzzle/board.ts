export type MatchstickCellKind = "digit" | "operator";

/** 数字の字の、棒が入る場所。並びは `MatchstickPlace` の `slot` の番号。 */
export const matchstickDigitSlots = [
  "top",
  "upper-left",
  "upper-right",
  "middle",
  "lower-left",
  "lower-right",
  "bottom",
] as const;

/**
 * 記号の字の、棒が入る場所。並びは `MatchstickPlace` の `slot` の番号。
 * 1本だけの横棒は、いつも `center` にあるものとして扱う。`parallel` は「＝」の2本目の横棒。
 */
export const matchstickOperatorSlots = [
  "center",
  "parallel",
  "vertical",
] as const;

export type MatchstickDigitSlot = (typeof matchstickDigitSlots)[number];
export type MatchstickOperatorSlot = (typeof matchstickOperatorSlots)[number];

/** 式の1字。`sticks` は、棒のある場所の番号のビットを立てた数。 */
export type MatchstickCell = {
  kind: MatchstickCellKind;
  sticks: number;
};

export type MatchstickBoard = readonly MatchstickCell[];

/** 棒が1本入る場所。 */
export type MatchstickPlace = {
  cellIndex: number;
  slot: number;
};

const digitSlotNumbers = matchstickDigitSlots.map((_, slot) => slot);

const center = matchstickOperatorSlots.indexOf("center");
const parallel = matchstickOperatorSlots.indexOf("parallel");
const vertical = matchstickOperatorSlots.indexOf("vertical");

function hasStick({ sticks }: MatchstickCell, slot: number): boolean {
  return (sticks & (1 << slot)) !== 0;
}

/**
 * 持てる棒の場所。「＋」は縦の棒だけ、「＝」は2本のうち決まった1本だけにする。
 * どちらの棒を取っても、残る棒は「−」の1本として扱うので、結果が同じになる。
 */
function listCellStickSlots(cell: MatchstickCell): number[] {
  if (cell.kind === "digit") {
    return digitSlotNumbers.filter((slot) => hasStick(cell, slot));
  }
  const lastSlot = [vertical, parallel, center].find((slot) =>
    hasStick(cell, slot),
  );
  return lastSlot === undefined ? [] : [lastSlot];
}

/** 棒を置ける場所。記号の字には2本までしか置けず、棒の無い記号の字には横棒しか置けない。 */
function listCellOpenSlots(cell: MatchstickCell): number[] {
  if (cell.kind === "digit") {
    return digitSlotNumbers.filter((slot) => !hasStick(cell, slot));
  }
  if (!hasStick(cell, center)) {
    return [center];
  }
  return hasStick(cell, parallel) || hasStick(cell, vertical)
    ? []
    : [parallel, vertical];
}

function listPlaces(
  board: MatchstickBoard,
  listSlots: (cell: MatchstickCell) => number[],
): MatchstickPlace[] {
  return board.flatMap((cell, cellIndex) =>
    listSlots(cell).map((slot) => ({ cellIndex, slot })),
  );
}

export function listMatchstickSticks(
  board: MatchstickBoard,
): MatchstickPlace[] {
  return listPlaces(board, listCellStickSlots);
}

export function listMatchstickOpenPlaces(
  board: MatchstickBoard,
): MatchstickPlace[] {
  return listPlaces(board, listCellOpenSlots);
}

export function isSameMatchstickPlace(
  left: MatchstickPlace,
  right: MatchstickPlace,
): boolean {
  return left.cellIndex === right.cellIndex && left.slot === right.slot;
}

function countBits(value: number): number {
  let count = 0;
  for (let rest = value; rest !== 0; rest &= rest - 1) {
    count += 1;
  }
  return count;
}

/** `from` にあって `to` に無い棒の数。 */
export function countMissingMatchsticks(
  from: MatchstickBoard,
  to: MatchstickBoard,
): number {
  return from.reduce(
    (count, { sticks }, cellIndex) =>
      count + countBits(sticks & ~(to[cellIndex]?.sticks ?? 0)),
    0,
  );
}

export function hasSameMatchsticks(
  left: MatchstickBoard,
  right: MatchstickBoard,
): boolean {
  return left.every(
    ({ sticks }, cellIndex) => sticks === right[cellIndex]?.sticks,
  );
}
