import {
  createMatchstickDigitCell,
  createMatchstickOperatorCell,
  type MatchstickBoard,
  type MatchstickCell,
  type MatchstickDigitSlot,
  type MatchstickOperatorSlot,
  matchstickDigitSlots,
} from "@/games/matchstick/puzzle/board";

const digitShapes: readonly (readonly MatchstickDigitSlot[])[] = [
  ["top", "upper-left", "upper-right", "lower-left", "lower-right", "bottom"],
  ["upper-right", "lower-right"],
  ["top", "upper-right", "middle", "lower-left", "bottom"],
  ["top", "upper-right", "middle", "lower-right", "bottom"],
  ["upper-left", "upper-right", "middle", "lower-right"],
  ["top", "upper-left", "middle", "lower-right", "bottom"],
  ["top", "upper-left", "middle", "lower-left", "lower-right", "bottom"],
  ["top", "upper-right", "lower-right"],
  matchstickDigitSlots,
  ["top", "upper-left", "upper-right", "middle", "lower-right", "bottom"],
];

/** ふつうの形のほかに、同じ数字として読む形。 */
const variantDigitShapes: readonly (readonly [
  digit: string,
  shape: readonly MatchstickDigitSlot[],
])[] = [
  ["1", ["upper-left", "lower-left"]],
  ["6", ["upper-left", "middle", "lower-left", "lower-right", "bottom"]],
  ["7", ["top", "upper-left", "upper-right", "lower-right"]],
  ["9", ["top", "upper-left", "upper-right", "middle", "lower-right"]],
];

const operatorShapes: readonly (readonly [
  operator: string,
  shape: readonly MatchstickOperatorSlot[],
])[] = [
  ["-", ["center"]],
  ["+", ["center", "vertical"]],
  ["=", ["center", "parallel"]],
];

const cellByCharacter: ReadonlyMap<string, MatchstickCell> = new Map([
  ...digitShapes.map((shape, digit): [string, MatchstickCell] => [
    String(digit),
    createMatchstickDigitCell(shape),
  ]),
  ...operatorShapes.map(([operator, shape]): [string, MatchstickCell] => [
    operator,
    createMatchstickOperatorCell(shape),
  ]),
]);

/** `character` と読む字の形。ふつうの形を先頭に置く。 */
export function listMatchstickCharacterCells(
  character: string,
): readonly MatchstickCell[] {
  const cell = cellByCharacter.get(character);
  return cell === undefined
    ? []
    : [
        cell,
        ...variantDigitShapes
          .filter(([digit]) => digit === character)
          .map(([, shape]) => createMatchstickDigitCell(shape)),
      ];
}

function toCellKey({ kind, sticks }: MatchstickCell): string {
  return `${kind}:${sticks}`;
}

const characterByCell: ReadonlyMap<string, string> = new Map([
  ...[...cellByCharacter].map(([character, cell]): [string, string] => [
    toCellKey(cell),
    character,
  ]),
  ...variantDigitShapes.map(([digit, shape]): [string, string] => [
    toCellKey(createMatchstickDigitCell(shape)),
    digit,
  ]),
]);

/** `equation` は、0〜9 と `+`・`-`・`=` で書いた式。どの字もふつうの形で並べる。 */
export function createMatchstickBoard(equation: string): MatchstickBoard {
  return [...equation].map((character) => {
    const cell = cellByCharacter.get(character);
    if (cell === undefined) {
      throw new RangeError(`Matchsticks cannot write "${character}"`);
    }
    return { ...cell };
  });
}

/** 数字にも記号にも見えない字が1つでもあれば `null`。 */
export function readMatchstickEquation(board: MatchstickBoard): string | null {
  const characters = board.map((cell) => characterByCell.get(toCellKey(cell)));
  return characters.includes(undefined) ? null : characters.join("");
}

const sidePattern = /^(?:0|[1-9]\d*)(?:[+-](?:0|[1-9]\d*))*$/;

function calculateSide(side: string): number | null {
  return sidePattern.test(side)
    ? (side.match(/[+-]?\d+/g) ?? []).reduce(
        (sum, term) => sum + Number(term),
        0,
      )
    : null;
}

/** 「＝」が1つだけあり、両辺の計算が合うか。`05` のように0で始まる2けたの数は、数と認めない。 */
export function isCorrectMatchstickEquation(equation: string): boolean {
  const sides = equation.split("=");
  if (sides.length !== 2) {
    return false;
  }
  const [left, right] = sides.map(calculateSide);
  return left !== null && left === right;
}

export function isMatchstickSolved(board: MatchstickBoard): boolean {
  const equation = readMatchstickEquation(board);
  return equation !== null && isCorrectMatchstickEquation(equation);
}
