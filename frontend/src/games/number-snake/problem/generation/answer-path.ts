import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/** 順番ごとのマスの番号（行×一辺＋列）。全部のマスを1回ずつ通り、続くマスは縦・横・斜めで隣り合う。 */
export type AnswerPath = readonly number[];

/** マスの数にこの数を掛けた回数だけつなぎ替える。少ないと、始めの折り返しの形が残る。 */
const MIXING_ROUNDS_PER_CELL = 30;

/** 1行ごとに向きを変えて折り返す道。 */
function createFoldedPath(size: number): number[] {
  return Array.from({ length: size * size }, (_, order) => {
    const row = Math.floor(order / size);
    const offset = order % size;
    return row * size + (row % 2 === 0 ? offset : size - 1 - offset);
  });
}

function listNeighborCells(size: number, cellIndex: number): number[] {
  const row = Math.floor(cellIndex / size);
  const column = cellIndex % size;
  return Array.from({ length: size * size }, (_, index) => index).filter(
    (index) =>
      index !== cellIndex &&
      Math.abs(Math.floor(index / size) - row) <= 1 &&
      Math.abs((index % size) - column) <= 1,
  );
}

/** 道の端を、隣り合う道の途中へつなぎ替えることを繰り返して混ぜる。 */
export function createMixedAnswerPath(
  size: number,
  random: ProblemRandom,
): AnswerPath {
  const path = createFoldedPath(size);
  const orders: number[] = Array(path.length).fill(0);
  path.forEach((cellIndex, order) => {
    orders[cellIndex] = order;
  });
  const neighbors = path.map((_, cellIndex) =>
    listNeighborCells(size, cellIndex),
  );

  function pickNeighborOrder(cellIndex: number): number {
    return orders[pickProblemValue(neighbors[cellIndex] ?? [], random)] ?? 0;
  }

  /** `start` から `end` の手前までの向きを逆にする。 */
  function reverseSection(start: number, end: number): void {
    const section = path.slice(start, end).reverse();
    section.forEach((cellIndex, offset) => {
      path[start + offset] = cellIndex;
      orders[cellIndex] = start + offset;
    });
  }

  for (
    let round = 0;
    round < path.length * MIXING_ROUNDS_PER_CELL;
    round += 1
  ) {
    if (random() < 0.5) {
      reverseSection(pickNeighborOrder(path.at(-1) ?? 0) + 1, path.length);
    } else {
      reverseSection(0, pickNeighborOrder(path[0] ?? 0));
    }
  }
  return path;
}
