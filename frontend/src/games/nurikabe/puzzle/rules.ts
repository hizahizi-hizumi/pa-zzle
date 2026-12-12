import {
  listNurikabeBlockCells,
  listNurikabeBlockCorners,
  listNurikabeNeighbors,
  type NurikabeBoard,
  type NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";

/**
 * 今の盤面で、空白をどう決めても直らない決まりの破れ。答えとの照合は含めない。
 * 島のマスは数字と島の印、まとまりは縦横のつながりで数える。
 * - `seaBlockCorners`: 海で埋まった2×2の、左上のマス。
 * - `crowdedIslandCells`: 数字が2つ以上ある島のマス。
 * - `oversizedIslandCells`: 数字が1つの島で、数字より広い島のマス。
 * - `undersizedIslandCells`: 海と盤の端に閉じられ、空白を全部島にしても数字に届かない島のマス。
 * - `numberlessIslandCells`: 海と盤の端に閉じられ、空白を全部島にしても数字とつながらない島の印。
 *   空白だけのまとまりは、海に塗れば済むので含めない。
 * - `isolatedSeaCells`: 空白を通ってもほかの海とつながれない海のマス。つながれる海のまとまりのうち、海のマスが最も多いもの
 *   （同じ数なら先のマスを含むもの）を本体とみなし、それ以外を返す。ちょうどの広さで閉じた島の空白は、海にすると島が狭くなって
 *   直らないので、通れるマスに数えない。
 */
export type NurikabeRuleViolations = {
  seaBlockCorners: readonly number[];
  crowdedIslandCells: readonly number[];
  oversizedIslandCells: readonly number[];
  undersizedIslandCells: readonly number[];
  numberlessIslandCells: readonly number[];
  isolatedSeaCells: readonly number[];
};

type CellPredicate = (cellIndex: number) => boolean;

function listComponents(
  width: number,
  height: number,
  includes: CellPredicate,
): number[][] {
  const visited = new Set<number>();
  const components: number[][] = [];
  for (let start = 0; start < width * height; start += 1) {
    if (visited.has(start) || !includes(start)) {
      continue;
    }
    visited.add(start);
    const component: number[] = [];
    const pending = [start];
    for (let cell = pending.pop(); cell !== undefined; cell = pending.pop()) {
      component.push(cell);
      for (const neighbor of listNurikabeNeighbors(width, height, cell)) {
        if (!visited.has(neighbor) && includes(neighbor)) {
          visited.add(neighbor);
          pending.push(neighbor);
        }
      }
    }
    components.push(component.sort((left, right) => left - right));
  }
  return components;
}

type CellReader = {
  isSea: CellPredicate;
  isIsland: CellPredicate;
  listClues: (cells: readonly number[]) => number[];
};

/** 数字のマスは、盤面の状態によらず島として読む。 */
function createCellReader(
  { clues }: NurikabeClueGrid,
  { cells }: NurikabeBoard,
): CellReader {
  function getClue(cellIndex: number): number | null {
    return clues[cellIndex] ?? null;
  }
  return {
    isSea(cellIndex) {
      return getClue(cellIndex) === null && cells[cellIndex] === "sea";
    },
    isIsland(cellIndex) {
      return getClue(cellIndex) !== null || cells[cellIndex] === "island";
    },
    listClues(component) {
      return component.flatMap((cellIndex) => {
        const clue = getClue(cellIndex);
        return clue === null ? [] : [clue];
      });
    },
  };
}

function findSeaBlockCorners(
  { width, height }: NurikabeBoard,
  isSea: CellPredicate,
): number[] {
  return listNurikabeBlockCorners(width, height).filter((corner) =>
    listNurikabeBlockCells(width, corner).every(isSea),
  );
}

function sortCells(cells: Iterable<number>): number[] {
  return [...new Set(cells)].sort((left, right) => left - right);
}

function findIsolatedSeaCells(
  { width, height }: NurikabeBoard,
  { isSea, isIsland }: CellReader,
  settledCells: ReadonlySet<number>,
): number[] {
  const seaGroups = listComponents(
    width,
    height,
    (cellIndex) => !isIsland(cellIndex) && !settledCells.has(cellIndex),
  )
    .map((component) => component.filter(isSea))
    .filter((seaCells) => seaCells.length > 0);
  const mainGroup = seaGroups.reduce<number[] | null>(
    (largest, group) =>
      largest === null || group.length > largest.length ? group : largest,
    null,
  );
  return sortCells(seaGroups.filter((group) => group !== mainGroup).flat());
}

export function findNurikabeRuleViolations(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
): NurikabeRuleViolations {
  const reader = createCellReader(clueGrid, board);
  const { width, height } = board;
  const islands = listComponents(width, height, reader.isIsland);
  const regions = listComponents(
    width,
    height,
    (cellIndex) => !reader.isSea(cellIndex),
  );

  const crowdedIslandCells: number[] = [];
  const oversizedIslandCells: number[] = [];
  for (const island of islands) {
    const islandClues = reader.listClues(island);
    const [clue] = islandClues;
    if (islandClues.length > 1) {
      crowdedIslandCells.push(...island);
    } else if (clue !== undefined && island.length > clue) {
      oversizedIslandCells.push(...island);
    }
  }

  const undersizedIslandCells: number[] = [];
  const numberlessIslandCells: number[] = [];
  const settledCells = new Set<number>();
  for (const region of regions) {
    const regionClues = reader.listClues(region);
    if (regionClues.length === 1 && regionClues[0] === region.length) {
      for (const cellIndex of region) settledCells.add(cellIndex);
    }
    const regionCells = new Set(region);
    const islandsInRegion = islands.filter(([cell]) =>
      cell === undefined ? false : regionCells.has(cell),
    );
    if (regionClues.length === 0) {
      numberlessIslandCells.push(...islandsInRegion.flat());
      continue;
    }
    for (const island of islandsInRegion) {
      const tooSmall = reader
        .listClues(island)
        .some((clue) => region.length < clue);
      if (tooSmall) {
        undersizedIslandCells.push(...island);
      }
    }
  }

  return {
    seaBlockCorners: findSeaBlockCorners(board, reader.isSea),
    crowdedIslandCells: sortCells(crowdedIslandCells),
    oversizedIslandCells: sortCells(oversizedIslandCells),
    undersizedIslandCells: sortCells(undersizedIslandCells),
    numberlessIslandCells: sortCells(numberlessIslandCells),
    isolatedSeaCells: findIsolatedSeaCells(board, reader, settledCells),
  };
}

export function hasNurikabeRuleViolation(
  violations: NurikabeRuleViolations,
): boolean {
  return Object.values(violations).some((cells) => cells.length > 0);
}

/** 違反に入るマス。2×2の海は4マスとも含める。行優先の順に返す。 */
export function listNurikabeViolatingCells(
  width: number,
  violations: NurikabeRuleViolations,
): number[] {
  const { seaBlockCorners, ...cellViolations } = violations;
  return sortCells([
    ...seaBlockCorners.flatMap((corner) =>
      listNurikabeBlockCells(width, corner),
    ),
    ...Object.values(cellViolations).flat(),
  ]);
}

/**
 * ちょうどの広さで閉じた島の数字のマス。海と盤の端に閉じられたまとまりに数字が1つだけあり、
 * まとまりの広さが数字と同じなら、まとまりの空白はすべて島に決まる。
 */
export function findNurikabeSettledClueCells(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
): number[] {
  const reader = createCellReader(clueGrid, board);
  const settledClueCells = listComponents(
    board.width,
    board.height,
    (cellIndex) => !reader.isSea(cellIndex),
  ).flatMap(function findSettledClue(region) {
    const regionClues = reader.listClues(region);
    const clueCell = region.find(
      (cellIndex) => (clueGrid.clues[cellIndex] ?? null) !== null,
    );
    return regionClues.length === 1 &&
      regionClues[0] === region.length &&
      clueCell !== undefined
      ? [clueCell]
      : [];
  });
  return sortCells(settledClueCells);
}

/**
 * 空白を島とみなして、4つの決まりをすべて満たすか。島の印は付けなくてよい。
 * 海と盤の端で区切ったまとまりがそれぞれ島になり、数字が1つだけで広さが数字と同じで、
 * 海が縦横にひとつながりで、2×2に固まっていなければ満たす。
 */
export function isNurikabeSolved(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
): boolean {
  const { isSea, listClues } = createCellReader(clueGrid, board);
  const { width, height } = board;
  const islandsHoldOneMatchingClue = listComponents(
    width,
    height,
    (cellIndex) => !isSea(cellIndex),
  ).every((island) => {
    const islandClues = listClues(island);
    return islandClues.length === 1 && islandClues[0] === island.length;
  });
  return (
    islandsHoldOneMatchingClue &&
    listComponents(width, height, isSea).length <= 1 &&
    findSeaBlockCorners(board, isSea).length === 0
  );
}
