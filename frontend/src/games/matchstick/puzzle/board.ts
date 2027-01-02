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
 * 1本だけの横棒は、棒を持ち上げている間のほかは、いつも `center` にある。「＝」は `center` が上、`parallel` が下。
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

function fillSlots<Slot extends string>(
  slots: readonly Slot[],
  filled: readonly Slot[],
): number {
  return filled.reduce(
    (sticks, slot) => sticks | (1 << slots.indexOf(slot)),
    0,
  );
}

export function createMatchstickDigitCell(
  filled: readonly MatchstickDigitSlot[],
): MatchstickCell {
  return { kind: "digit", sticks: fillSlots(matchstickDigitSlots, filled) };
}

export function createMatchstickOperatorCell(
  filled: readonly MatchstickOperatorSlot[],
): MatchstickCell {
  return {
    kind: "operator",
    sticks: fillSlots(matchstickOperatorSlots, filled),
  };
}

function hasStick({ sticks }: MatchstickCell, slot: number): boolean {
  return (sticks & (1 << slot)) !== 0;
}

export function hasMatchstickAt(
  board: MatchstickBoard,
  { cellIndex, slot }: MatchstickPlace,
): boolean {
  const cell = board[cellIndex];
  return cell !== undefined && hasStick(cell, slot);
}

/** 棒があれば取り、無ければ置く。 */
export function toggleMatchstick(
  board: MatchstickBoard,
  { cellIndex, slot }: MatchstickPlace,
): MatchstickBoard {
  return board.map((cell, index) =>
    index === cellIndex ? { ...cell, sticks: cell.sticks ^ (1 << slot) } : cell,
  );
}

/** 「＝」から `center` の棒を取って残った `parallel` の棒を、1本だけの横棒の場所の `center` に直す。 */
export function settleMatchsticks(board: MatchstickBoard): MatchstickBoard {
  return board.map((cell) =>
    cell.kind === "operator" &&
    hasStick(cell, parallel) &&
    !hasStick(cell, center)
      ? { ...cell, sticks: cell.sticks ^ (1 << parallel) ^ (1 << center) }
      : cell,
  );
}

/** 持てる棒の場所。2本が真ん中で重なる「＋」は押し分けられないので、縦の棒だけにする。横の棒を取っても、残る棒は「−」の1本として扱うので結果は同じになる。 */
function listCellStickSlots(cell: MatchstickCell): number[] {
  if (cell.kind === "digit") {
    return digitSlotNumbers.filter((slot) => hasStick(cell, slot));
  }
  return hasStick(cell, vertical)
    ? [vertical]
    : [center, parallel].filter((slot) => hasStick(cell, slot));
}

/** 棒を置ける場所。記号の字には2本までしか置けず、棒の無い記号の字には横棒しか置けない。 */
function listCellOpenSlots(cell: MatchstickCell): number[] {
  if (cell.kind === "digit") {
    return digitSlotNumbers.filter((slot) => !hasStick(cell, slot));
  }
  if (hasStick(cell, parallel)) {
    return hasStick(cell, center) ? [] : [center, vertical];
  }
  if (!hasStick(cell, center)) {
    return [center];
  }
  return hasStick(cell, vertical) ? [] : [parallel, vertical];
}

function listPlaces(
  board: MatchstickBoard,
  listSlots: (cell: MatchstickCell) => number[],
): MatchstickPlace[] {
  return board.flatMap((cell, cellIndex) =>
    listSlots(cell).map((slot) => ({ cellIndex, slot })),
  );
}

function listFilledSlots(cell: MatchstickCell): number[] {
  const slots: readonly string[] =
    cell.kind === "digit" ? matchstickDigitSlots : matchstickOperatorSlots;
  return slots.flatMap((_, slot) => (hasStick(cell, slot) ? [slot] : []));
}

/** 盤面にある棒の全部。「＋」の横の棒のように、持てない棒も含む。 */
export function listPlacedMatchsticks(
  board: MatchstickBoard,
): MatchstickPlace[] {
  return listPlaces(board, listFilledSlots);
}

/** 持てる棒の全部。 */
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

export function getMatchstickPlaceKey({
  cellIndex,
  slot,
}: MatchstickPlace): string {
  return `${cellIndex}:${slot}`;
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
