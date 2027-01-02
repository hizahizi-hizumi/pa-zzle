import {
  listPegHoles,
  type PegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  findPegSolitaireHole,
  type PegSolitairePosition,
} from "@/games/peg-solitaire/puzzle/board";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";

const { holes, rowCount, columnCount } = pegSolitaireCrossBoard;

/** 盤の回転と裏返しの8通り。1つ目は動かさない。 */
const orientations: readonly ((
  position: PegSolitairePosition,
) => PegSolitairePosition)[] = [false, true].flatMap((mirrored) =>
  [0, 1, 2, 3].map((turnCount) => (position: PegSolitairePosition) => {
    let { row, column } = position;
    for (let turn = 0; turn < turnCount; turn += 1) {
      [row, column] = [column, rowCount - 1 - row];
    }
    return { row, column: mirrored ? columnCount - 1 - column : column };
  }),
);

/** 33穴を11穴ずつに分けて、動かした先の並びの数を引く表にする。 */
const PART_HOLE_COUNT = 11;
const PART_SIZE = 2 ** PART_HOLE_COUNT;
const partCount = holes.length / PART_HOLE_COUNT;

const orientationTables = orientations.map((orient) => {
  const moved = holes.map(
    (hole) => 2 ** findPegSolitaireHole(pegSolitaireCrossBoard, orient(hole))!,
  );
  return Array.from({ length: partCount }, (_, part) => {
    const table = new Float64Array(PART_SIZE);
    for (let value = 1; value < PART_SIZE; value += 1) {
      const lowest = value & -value;
      table[value] =
        table[value ^ lowest]! +
        moved[part * PART_HOLE_COUNT + 31 - Math.clz32(lowest)]!;
    }
    return table;
  });
});

/** 盤の回転・裏返しの8通りの向きにした並び。1つ目は、渡した並び。 */
export function listOrientedPositions(position: PegPosition): PegPosition[] {
  const first = position % PART_SIZE;
  const second = Math.floor(position / PART_SIZE) % PART_SIZE;
  const third = Math.floor(position / PART_SIZE ** 2);
  return orientationTables.map(
    ([firstTable, secondTable, thirdTable]) =>
      firstTable![first]! + secondTable![second]! + thirdTable![third]!,
  );
}

/** 盤の回転・裏返しで重なる並びの中で、数が最も小さい並び。 */
export function toCanonicalPosition(position: PegPosition): PegPosition {
  return Math.min(...listOrientedPositions(position));
}

export function listCanonicalPositions(
  positions: Iterable<PegPosition>,
): ReadonlySet<PegPosition> {
  const canonicalPositions = new Set<PegPosition>();
  for (const position of positions) {
    canonicalPositions.add(toCanonicalPosition(position));
  }
  return canonicalPositions;
}

/** 回転・裏返し・盤の上での置き場所の違いを消した、ペグの形。同じ形なら同じ数になる。 */
export type PegFigure = number;

/** 左上へ寄せた (行, 列) を、行が上のものから並べた番号で表す。 */
function listAlignedCells(
  pegs: readonly PegSolitairePosition[],
  orient: (position: PegSolitairePosition) => PegSolitairePosition,
): number[] {
  const turned = pegs.map(orient);
  const top = Math.min(...turned.map(({ row }) => row));
  const left = Math.min(...turned.map(({ column }) => column));
  return turned
    .map(({ row, column }) => (row - top) * columnCount + (column - left))
    .sort((first, second) => first - second);
}

function compareCells(
  left: readonly number[],
  right: readonly number[],
): number {
  const index = left.findIndex((cell, order) => cell !== right[order]);
  return index === -1 ? 0 : left[index]! - right[index]!;
}

export function toPegFigure(position: PegPosition): PegFigure {
  const pegs = listPegHoles(position).map((holeIndex) => holes[holeIndex]!);
  const [first] = orientations
    .map((orient) => listAlignedCells(pegs, orient))
    .sort(compareCells);
  return first!.reduce((sum, cell) => sum + 2 ** cell, 0);
}
