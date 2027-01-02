import {
  findPegSolitaireHole,
  type PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";

/**
 * 十字の33穴の盤の、ペグの並び。ペグのある穴の番号 i の `2 ** i` を足した数。
 * 33穴は1つの32ビット整数に入らないので、ビットで調べるときは、0〜31番の穴（`| 0`）と32番の穴を分けて見る。
 */
export type PegPosition = number;

const { holes } = pegSolitaireCrossBoard;
const LOW_HOLE_COUNT = 32;
const LAST_HOLE = 2 ** LOW_HOLE_COUNT;

/** 盤の上で、跳ぶ前の穴・跳び越す穴・跳ぶ先の穴になる3つの穴。 */
export type PegLine = { from: number; over: number; to: number };

const directions = [
  { row: 0, column: 1 },
  { row: 1, column: 0 },
  { row: 0, column: -1 },
  { row: -1, column: 0 },
];

export const pegLines: readonly PegLine[] = holes.flatMap(
  ({ row, column }, from) =>
    directions.flatMap((direction) => {
      const [over, to] = [1, 2].map((distance) =>
        findPegSolitaireHole(pegSolitaireCrossBoard, {
          row: row + direction.row * distance,
          column: column + direction.column * distance,
        }),
      );
      return over == null || to == null ? [] : [{ from, over, to }];
    }),
);

export function toPegPosition(holeIndices: Iterable<number>): PegPosition {
  let position = 0;
  for (const holeIndex of holeIndices) {
    position += 2 ** holeIndex;
  }
  return position;
}

export function readPegPosition(pegs: PegSolitairePegs): PegPosition {
  return toPegPosition(
    pegs.flatMap((peg, holeIndex) => (peg ? [holeIndex] : [])),
  );
}

export function hasPeg(position: PegPosition, holeIndex: number): boolean {
  return holeIndex < LOW_HOLE_COUNT
    ? ((position | 0) & (1 << holeIndex)) !== 0
    : position >= LAST_HOLE;
}

/** ペグのある穴の番号を、小さい順に並べる。 */
export function listPegHoles(position: PegPosition): number[] {
  const pegHoles: number[] = [];
  let low = position | 0;
  while (low !== 0) {
    const lowest = low & -low;
    pegHoles.push(31 - Math.clz32(lowest));
    low ^= lowest;
  }
  if (position >= LAST_HOLE) {
    pegHoles.push(LOW_HOLE_COUNT);
  }
  return pegHoles;
}

export function toPegSolitairePegs(position: PegPosition): PegSolitairePegs {
  return holes.map((_, holeIndex) => hasPeg(position, holeIndex));
}

/** 跳べるかを調べる穴の組と、跳んだときの並びの数の変わり方。 */
type MaskedLine = {
  pegMask: number;
  emptyMask: number;
  needsLastPeg: boolean;
  needsLastEmpty: boolean;
  change: number;
};

function maskOf(...holeIndices: readonly number[]): number {
  return holeIndices
    .filter((holeIndex) => holeIndex < LOW_HOLE_COUNT)
    .reduce((mask, holeIndex) => mask | (1 << holeIndex), 0);
}

const maskedLines: readonly MaskedLine[] = pegLines.map(
  ({ from, over, to }) => ({
    pegMask: maskOf(from, over),
    emptyMask: maskOf(to),
    needsLastPeg: [from, over].includes(LOW_HOLE_COUNT),
    needsLastEmpty: to === LOW_HOLE_COUNT,
    change: 2 ** to - 2 ** from - 2 ** over,
  }),
);

/** 1回跳んだ後の並びを全部並べる。違う手が同じ並びになることは無い。 */
export function listNextPositions(position: PegPosition): PegPosition[] {
  const low = position | 0;
  const hasLast = position >= LAST_HOLE;
  const next: PegPosition[] = [];
  for (const line of maskedLines) {
    if (
      (low & line.pegMask) === line.pegMask &&
      (low & line.emptyMask) === 0 &&
      (!line.needsLastPeg || hasLast) &&
      !(line.needsLastEmpty && hasLast)
    ) {
      next.push(position + line.change);
    }
  }
  return next;
}

/** 1回跳ぶとこの並びになる、跳ぶ前の並びを全部並べる。 */
export function listPreviousPositions(position: PegPosition): PegPosition[] {
  return pegLines
    .filter(
      ({ from, over, to }) =>
        hasPeg(position, to) &&
        !hasPeg(position, from) &&
        !hasPeg(position, over),
    )
    .map(({ from, over, to }) => position + 2 ** from + 2 ** over - 2 ** to);
}

export function hasOnePeg(position: PegPosition): boolean {
  const low = position | 0;
  return position >= LAST_HOLE
    ? low === 0
    : low !== 0 && (low & (low - 1)) === 0;
}

/**
 * ペグのかたまりどうしが届き合わないか。跳び越したペグが消えないと甘く見ても全部が1つにつながらなければ、どう跳んでも
 * 1つにできない。
 */
export function isPegPositionSplit(position: PegPosition): boolean {
  const groupOf = new Int8Array(holes.length).fill(-1);
  for (const holeIndex of listPegHoles(position)) {
    groupOf[holeIndex] = holeIndex;
  }
  function merge(holeIndex: number, group: number) {
    const merged = groupOf[holeIndex]!;
    if (merged === -1) {
      groupOf[holeIndex] = group;
      return;
    }
    for (let index = 0; index < groupOf.length; index += 1) {
      if (groupOf[index] === merged) {
        groupOf[index] = group;
      }
    }
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const { from, over, to } of pegLines) {
      const group = groupOf[from]!;
      if (
        group !== -1 &&
        groupOf[over] !== -1 &&
        (groupOf[over] !== group || groupOf[to] !== group)
      ) {
        merge(over, group);
        merge(to, group);
        changed = true;
      }
    }
  }
  return new Set(groupOf.values().filter((group) => group !== -1)).size > 1;
}
