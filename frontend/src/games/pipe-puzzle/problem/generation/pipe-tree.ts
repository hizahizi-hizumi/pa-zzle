import {
  countOpenings,
  DIRECTION_COUNT,
  type OpeningMask,
  oppositeDirections,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  NO_NEIGHBOR,
  type PipePuzzleReadingGrid,
} from "@/games/pipe-puzzle/problem/generation/reading-grid";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/** 全部のマスを輪なしで1つにつないだ、答えの形。マスごとの開いている口。 */
export type PipeTree = readonly OpeningMask[];

const MAXIMUM_OPENING_COUNT = 3;

const directionIndexes = Array.from(
  { length: DIRECTION_COUNT },
  (_, direction) => direction,
);

function connect(
  openings: OpeningMask[],
  cell: number,
  direction: number,
  neighbor: number,
): void {
  openings[cell] = openings[cell]! | (1 << direction);
  openings[neighbor] =
    openings[neighbor]! | (1 << oppositeDirections[direction]!);
}

/**
 * どのマスも三つまたまでの木を、1マスから伸ばして作る。
 * `newestRatio` は、いま伸ばしたばかりの先から続ける割合。0 なら丸く広がり、1 に近いほど長い管になる。
 */
export function growPipeTree(
  { cellCount, neighbors }: PipePuzzleReadingGrid,
  newestRatio: number,
  random: ProblemRandom,
): PipeTree {
  while (true) {
    const openings = new Array<OpeningMask>(cellCount).fill(0);
    const firstCell = Math.floor(random() * cellCount);
    const reached = new Set([firstCell]);
    const growing = [firstCell];
    while (growing.length > 0 && reached.size < cellCount) {
      const index =
        random() < newestRatio
          ? growing.length - 1
          : Math.floor(random() * growing.length);
      const cell = growing[index]!;
      const ways = directionIndexes.filter((direction) => {
        const neighbor = neighbors[cell * DIRECTION_COUNT + direction]!;
        return neighbor !== NO_NEIGHBOR && !reached.has(neighbor);
      });
      if (
        ways.length === 0 ||
        countOpenings(openings[cell]!) === MAXIMUM_OPENING_COUNT
      ) {
        growing.splice(index, 1);
        continue;
      }
      const direction = pickProblemValue(ways, random);
      const neighbor = neighbors[cell * DIRECTION_COUNT + direction]!;
      connect(openings, cell, direction, neighbor);
      reached.add(neighbor);
      growing.push(neighbor);
    }
    if (reached.size === cellCount) {
      return openings;
    }
  }
}

function listReachableCells(
  { neighbors }: PipePuzzleReadingGrid,
  openings: readonly OpeningMask[],
  start: number,
): ReadonlySet<number> {
  const reached = new Set([start]);
  // 回している間に足したマスも、続けて回る。
  for (const cell of reached) {
    for (const direction of directionIndexes) {
      if (((openings[cell]! >> direction) & 1) === 1) {
        reached.add(neighbors[cell * DIRECTION_COUNT + direction]!);
      }
    }
  }
  return reached;
}

/** つなぎ目を1か所外し、2つに分かれた木を別の所でつなぎ直す。 */
export function rewirePipeTree(
  grid: PipePuzzleReadingGrid,
  tree: PipeTree,
  random: ProblemRandom,
): PipeTree {
  const { cellCount, neighbors } = grid;
  while (true) {
    const cell = Math.floor(random() * cellCount);
    const direction = pickProblemValue(
      directionIndexes.filter((index) => ((tree[cell]! >> index) & 1) === 1),
      random,
    );
    const neighbor = neighbors[cell * DIRECTION_COUNT + direction]!;
    const openings = [...tree];
    openings[cell] = openings[cell]! & ~(1 << direction);
    openings[neighbor] =
      openings[neighbor]! & ~(1 << oppositeDirections[direction]!);
    const side = listReachableCells(grid, openings, cell);
    const connections = [...side]
      .filter((from) => countOpenings(openings[from]!) < MAXIMUM_OPENING_COUNT)
      .flatMap((from) =>
        directionIndexes.flatMap((way) => {
          const to = neighbors[from * DIRECTION_COUNT + way]!;
          return to !== NO_NEIGHBOR &&
            !side.has(to) &&
            countOpenings(openings[to]!) < MAXIMUM_OPENING_COUNT &&
            (from !== cell || to !== neighbor)
            ? [{ from, way, to }]
            : [];
        }),
      );
    if (connections.length === 0) {
      continue;
    }
    const { from, way, to } = pickProblemValue(connections, random);
    connect(openings, from, way, to);
    if (openings.every((mask) => mask !== 0)) {
      return openings;
    }
  }
}
