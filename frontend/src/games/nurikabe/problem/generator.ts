import {
  assessNurikabeDifficulty,
  isSameNurikabeAssessment,
  type NurikabeDifficultyAssessment,
} from "@/games/nurikabe/difficulty";
import { measureNurikabeScale } from "@/games/nurikabe/problem/difficulty-analysis";
import {
  getNurikabeGrid,
  type NurikabeGrid,
} from "@/games/nurikabe/problem/generation/grid";
import {
  type NurikabeReadingFeatures,
  solveNurikabeLikeHuman,
} from "@/games/nurikabe/problem/generation/human-solver";
import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";
import type { ProblemRandom } from "@/games/problem-seed";

/** `growProbability` は、新しい庭を置くより先に、既存の庭を広げるマスを試す確率。 */
export type NurikabeCandidateConditions = {
  size: number;
  islandSizeLimit: number;
  growProbability: number;
};

export const nurikabeCandidateConditions: readonly NurikabeCandidateConditions[] =
  [6, 7, 8, 9, 10, 12].flatMap((size) =>
    [4, 7, 12].flatMap((islandSizeLimit) =>
      [0.6, 0.85].map((growProbability) => ({
        size,
        islandSizeLimit,
        growProbability,
      })),
    ),
  );

const ISLAND_SHARE_MINIMUM = 0.3;
const ISLAND_SHARE_MAXIMUM = 0.42;
const SOLUTION_BOARD_ATTEMPTS = 50;
const REPAIR_LIMIT = 40;
const REPAIR_OPERATION_ATTEMPTS = 20;
const MOVE_CLUE_SHARE = 0.3;
const SPLIT_ISLAND_SHARE = 0.4;
const POLISH_LIMIT = 40;

export type NurikabeCandidate =
  | {
      status: "generated";
      problem: NurikabeProblem;
      solution: readonly boolean[];
      features: NurikabeReadingFeatures;
      assessment: NurikabeDifficultyAssessment;
      repairCount: number;
      polishTryCount: number;
      polishKeptCount: number;
    }
  | { status: "failed"; reason: "no-solution-board" | "repair-exhausted" };

function choose<T>(random: ProblemRandom, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)]!;
}

function shuffle<T>(random: ProblemRandom, items: T[]): void {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [items[index], items[other]] = [items[other]!, items[index]!];
  }
}

function keepsSeaConnectedAfterFilling(
  grid: NurikabeGrid,
  island: readonly boolean[],
  cell: number,
): boolean {
  let start = -1;
  let total = 0;
  for (let index = 0; index < grid.cellCount; index += 1) {
    if (!island[index] && index !== cell) {
      total += 1;
      if (start < 0) start = index;
    }
  }
  if (total === 0) return false;
  const seen = new Uint8Array(grid.cellCount);
  seen[start] = 1;
  const stack = [start];
  let count = 1;
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const neighbor of grid.neighbors[current]!) {
      if (!seen[neighbor] && !island[neighbor] && neighbor !== cell) {
        seen[neighbor] = 1;
        count += 1;
        stack.push(neighbor);
      }
    }
  }
  return count === total;
}

function measureMergedIsland(
  grid: NurikabeGrid,
  island: readonly boolean[],
  cell: number,
): number {
  const seen = new Set([cell]);
  const stack = [cell];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const neighbor of grid.neighbors[current]!) {
      if (island[neighbor] && !seen.has(neighbor)) {
        seen.add(neighbor);
        stack.push(neighbor);
      }
    }
  }
  return seen.size;
}

function makesSeaBlock(
  grid: NurikabeGrid,
  island: readonly boolean[],
  cell: number,
): boolean {
  return grid.blockIndicesByCell[cell]!.some((blockIndex) =>
    grid.blocks[blockIndex]!.every((blockCell) => !island[blockCell]),
  );
}

function listIslands(
  grid: NurikabeGrid,
  island: readonly boolean[],
): number[][] {
  const componentOf = new Int32Array(grid.cellCount).fill(-1);
  const islands: number[][] = [];
  for (let start = 0; start < grid.cellCount; start += 1) {
    if (!island[start] || componentOf[start]! >= 0) continue;
    const index = islands.length;
    componentOf[start] = index;
    const stack = [start];
    const cells: number[] = [];
    while (stack.length > 0) {
      const cell = stack.pop()!;
      cells.push(cell);
      for (const neighbor of grid.neighbors[cell]!) {
        if (island[neighbor] && componentOf[neighbor]! < 0) {
          componentOf[neighbor] = index;
          stack.push(neighbor);
        }
      }
    }
    islands.push(cells.sort((left, right) => left - right));
  }
  return islands;
}

/**
 * 全部壁から始め、壁の 2×2 があればその中のマスを、無ければ任意の壁のマスを庭にしていく。
 * 庭にするのは、壁が切れず、つながる庭が上限以下になるときだけ。2×2 が無くなり、庭のマスが目標の割合に届いたら終わる。
 * 庭にできるマスが無くなったときは、2×2 が無ければ目標に届かなくても完成とする。
 */
function createSolutionBoard(
  grid: NurikabeGrid,
  { islandSizeLimit, growProbability }: NurikabeCandidateConditions,
  random: ProblemRandom,
): boolean[] | null {
  const targetShare =
    ISLAND_SHARE_MINIMUM +
    (ISLAND_SHARE_MAXIMUM - ISLAND_SHARE_MINIMUM) * random();
  for (let attempt = 0; attempt < SOLUTION_BOARD_ATTEMPTS; attempt += 1) {
    const island: boolean[] = Array.from(
      { length: grid.cellCount },
      () => false,
    );
    let islandCount = 0;
    let completed = true;
    for (;;) {
      const openBlocks = grid.blocks.filter((block) =>
        block.every((cell) => !island[cell]),
      );
      if (
        openBlocks.length === 0 &&
        islandCount / grid.cellCount >= targetShare
      ) {
        break;
      }
      const candidates =
        openBlocks.length > 0
          ? [...choose(random, openBlocks)]
          : Array.from({ length: grid.cellCount }, (_, cell) => cell).filter(
              (cell) => !island[cell],
            );
      const growing = candidates.filter((cell) =>
        grid.neighbors[cell]!.some((neighbor) => island[neighbor]),
      );
      const fresh = candidates.filter((cell) => !growing.includes(cell));
      shuffle(random, growing);
      shuffle(random, fresh);
      const order =
        random() < growProbability
          ? [...growing, ...fresh]
          : [...fresh, ...growing];
      const placed = order.find(
        (cell) =>
          measureMergedIsland(grid, island, cell) <= islandSizeLimit &&
          keepsSeaConnectedAfterFilling(grid, island, cell),
      );
      if (placed === undefined) {
        completed = openBlocks.length === 0;
        break;
      }
      island[placed] = true;
      islandCount += 1;
    }
    if (completed) {
      return island;
    }
  }
  return null;
}

function placeClues(
  grid: NurikabeGrid,
  island: readonly boolean[],
  previousClueCells: ReadonlySet<number>,
  random: ProblemRandom,
): Map<number, number> {
  const clues = new Map<number, number>();
  for (const cells of listIslands(grid, island)) {
    const kept = cells.filter((cell) => previousClueCells.has(cell));
    clues.set(choose(random, kept.length > 0 ? kept : cells), cells.length);
  }
  return clues;
}

function toProblem(
  grid: NurikabeGrid,
  clues: ReadonlyMap<number, number>,
): NurikabeProblem {
  return {
    width: grid.width,
    height: grid.height,
    clues: Array.from(
      { length: grid.cellCount },
      (_, cell) => clues.get(cell) ?? null,
    ),
  };
}

type Reading = {
  solved: boolean;
  unknownCells: number[];
  features: NurikabeReadingFeatures;
};

function readCheckedAgainstSolution(
  grid: NurikabeGrid,
  clues: ReadonlyMap<number, number>,
  island: readonly boolean[],
): Reading {
  const solve = solveNurikabeLikeHuman(toProblem(grid, clues));
  if (solve.status === "contradiction") {
    throw new Error("Nurikabe reader contradicted a generated solution");
  }
  const unknownCells: number[] = [];
  solve.cells.forEach((cell, index) => {
    if (cell === null) {
      unknownCells.push(index);
    } else if ((cell === "island") !== island[index]) {
      throw new Error(
        `Nurikabe reader disagreed with the solution at ${index}`,
      );
    }
  });
  return {
    solved: solve.status === "solved",
    unknownCells,
    features: solve.features,
  };
}

function assess(
  grid: NurikabeGrid,
  clues: ReadonlyMap<number, number>,
  features: NurikabeReadingFeatures,
): NurikabeDifficultyAssessment {
  return assessNurikabeDifficulty({
    status: "analyzed",
    scale: measureNurikabeScale(toProblem(grid, clues)),
    features,
  });
}

/**
 * 読むモデルが止まった所（決まらない空白）の近くで、次のどれかを無作為に1つ行う。
 * 数字を庭の中で動かす／決まらない庭のマスを壁にして庭を分ける（壁が切れず 2×2 ができないとき）／
 * 決まらない壁のマスを庭にする（上限以下で壁が切れないとき）。
 */
function repair(
  grid: NurikabeGrid,
  island: boolean[],
  clues: Map<number, number>,
  unknownCells: readonly number[],
  islandSizeLimit: number,
  random: ProblemRandom,
): Map<number, number> | null {
  const islands = listIslands(grid, island);
  const islandOf = new Map<number, number>();
  islands.forEach((cells, index) => {
    for (const cell of cells) islandOf.set(cell, index);
  });
  const nearIslands = new Set<number>();
  for (const cell of unknownCells) {
    if (island[cell]) nearIslands.add(islandOf.get(cell)!);
    for (const neighbor of grid.neighbors[cell]!) {
      if (island[neighbor]) nearIslands.add(islandOf.get(neighbor)!);
    }
  }
  const sortedNearIslands = [...nearIslands].sort(
    (left, right) => left - right,
  );
  for (let attempt = 0; attempt < REPAIR_OPERATION_ATTEMPTS; attempt += 1) {
    const operation = random();
    if (operation < MOVE_CLUE_SHARE && sortedNearIslands.length > 0) {
      const cells = islands[choose(random, sortedNearIslands)]!;
      if (cells.length === 1) continue;
      const oldClue = cells.find((cell) => clues.has(cell))!;
      const newClue = choose(
        random,
        cells.filter((cell) => cell !== oldClue),
      );
      const moved = new Map(clues);
      moved.delete(oldClue);
      moved.set(newClue, cells.length);
      return moved;
    }
    if (operation < MOVE_CLUE_SHARE + SPLIT_ISLAND_SHARE) {
      const islandCells = unknownCells.filter((cell) => island[cell]);
      if (islandCells.length === 0) continue;
      const cell = choose(random, islandCells);
      if (grid.neighbors[cell]!.every((neighbor) => island[neighbor])) continue;
      island[cell] = false;
      if (makesSeaBlock(grid, island, cell)) {
        island[cell] = true;
        continue;
      }
      const kept = new Set(clues.keys());
      kept.delete(cell);
      return placeClues(grid, island, kept, random);
    }
    const seaCells = unknownCells.filter((cell) => !island[cell]);
    if (seaCells.length === 0) continue;
    const cell = choose(random, seaCells);
    if (measureMergedIsland(grid, island, cell) > islandSizeLimit) continue;
    if (!keepsSeaConnectedAfterFilling(grid, island, cell)) continue;
    island[cell] = true;
    return placeClues(grid, island, new Set(clues.keys()), random);
  }
  return null;
}

/**
 * 解き切れた問題の1マスの庭を隣の壁へ1マス伸ばし、読むモデルで解き切れて、分類が伸ばす前と同じときだけ残す。
 * 庭の形を読む所を増やし、数字の 1 ばかりの盤面を減らす。
 */
function polish(
  grid: NurikabeGrid,
  island: boolean[],
  initialClues: Map<number, number>,
  initialFeatures: NurikabeReadingFeatures,
  islandSizeLimit: number,
  random: ProblemRandom,
): {
  clues: Map<number, number>;
  features: NurikabeReadingFeatures;
  tryCount: number;
  keptCount: number;
} {
  const kept = assess(grid, initialClues, initialFeatures);
  let clues = initialClues;
  let features = initialFeatures;
  let tryCount = 0;
  let keptCount = 0;
  const failed = new Set<string>();
  while (tryCount < POLISH_LIMIT) {
    const candidates: [number, number][] = [];
    for (const cells of listIslands(grid, island)) {
      if (cells.length !== 1) continue;
      const single = cells[0]!;
      for (const neighbor of grid.neighbors[single]!) {
        if (island[neighbor] || failed.has(`${single},${neighbor}`)) continue;
        if (measureMergedIsland(grid, island, neighbor) > islandSizeLimit)
          continue;
        if (!keepsSeaConnectedAfterFilling(grid, island, neighbor)) continue;
        candidates.push([single, neighbor]);
      }
    }
    if (candidates.length === 0) break;
    candidates.sort(
      ([leftSingle, leftNeighbor], [rightSingle, rightNeighbor]) =>
        leftSingle === rightSingle
          ? leftNeighbor - rightNeighbor
          : leftSingle - rightSingle,
    );
    const [single, neighbor] = choose(random, candidates);
    tryCount += 1;
    island[neighbor] = true;
    const nextClues = placeClues(grid, island, new Set(clues.keys()), random);
    const reading = readCheckedAgainstSolution(grid, nextClues, island);
    if (
      reading.solved &&
      isSameNurikabeAssessment(assess(grid, nextClues, reading.features), kept)
    ) {
      clues = nextClues;
      features = reading.features;
      keptCount += 1;
    } else {
      island[neighbor] = false;
      failed.add(`${single},${neighbor}`);
    }
  }
  return { clues, features, tryCount, keptCount };
}

/**
 * 1つの候補を作る。答えの盤面を作り、庭ごとに数字を置き、読むモデル（段1〜6）で解き切れるまで直してから磨く。
 * どのレベルに入るかは作った後の分類で決まり、生成条件はレベルに直結させない。
 */
export function generateNurikabeCandidate(
  conditions: NurikabeCandidateConditions,
  random: ProblemRandom,
): NurikabeCandidate {
  const grid = getNurikabeGrid(conditions.size, conditions.size);
  const island = createSolutionBoard(grid, conditions, random);
  if (island === null) {
    return { status: "failed", reason: "no-solution-board" };
  }
  let clues = placeClues(grid, island, new Set(), random);
  for (let repairCount = 0; repairCount <= REPAIR_LIMIT; repairCount += 1) {
    const reading = readCheckedAgainstSolution(grid, clues, island);
    if (reading.solved) {
      const polished = polish(
        grid,
        island,
        clues,
        reading.features,
        conditions.islandSizeLimit,
        random,
      );
      const problem = toProblem(grid, polished.clues);
      return {
        status: "generated",
        problem,
        solution: [...island],
        features: polished.features,
        assessment: assess(grid, polished.clues, polished.features),
        repairCount,
        polishTryCount: polished.tryCount,
        polishKeptCount: polished.keptCount,
      };
    }
    if (repairCount === REPAIR_LIMIT) break;
    clues =
      repair(
        grid,
        island,
        clues,
        reading.unknownCells,
        conditions.islandSizeLimit,
        random,
      ) ?? clues;
  }
  return { status: "failed", reason: "repair-exhausted" };
}
