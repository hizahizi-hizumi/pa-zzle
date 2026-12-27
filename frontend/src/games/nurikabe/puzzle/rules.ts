import {
  listNurikabeBlockCells,
  listNurikabeBlockCorners,
  listNurikabeNeighbors,
  type NurikabeBoard,
  type NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";

export type NurikabeRuleViolations = {
  seaBlockCorners: readonly number[];
  crowdedIslandCells: readonly number[];
  oversizedIslandCells: readonly number[];
  undersizedIslandCells: readonly number[];
  numberlessIslandCells: readonly number[];
  isolatedSeaCells: readonly number[];
};

type CellPredicate = (cellIndex: number) => boolean;

/** `includes` に当たるマスを、縦横につながるまとまりごとに分ける。 */
export function listNurikabeComponents(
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
  closedIslandCells: ReadonlySet<number>,
): number[] {
  // ちょうどの広さで囲んだ庭の空白は、壁にすると庭が狭くなって直らないので、壁の通り道に数えない。
  const seaGroups = listNurikabeComponents(
    width,
    height,
    (cellIndex) => !isIsland(cellIndex) && !closedIslandCells.has(cellIndex),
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
  const islands = listNurikabeComponents(width, height, reader.isIsland);
  const regions = listNurikabeComponents(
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
  const closedIslandCells = new Set<number>();
  for (const region of regions) {
    const regionClues = reader.listClues(region);
    if (regionClues.length === 1 && regionClues[0] === region.length) {
      for (const cellIndex of region) closedIslandCells.add(cellIndex);
    }
    const regionCells = new Set(region);
    const islandsInRegion = islands.filter(([cell]) =>
      cell === undefined ? false : regionCells.has(cell),
    );
    if (regionClues.length === 0) {
      // 空白だけのまとまりは壁を塗れば済むので、庭の印があるマスだけを返す。
      numberlessIslandCells.push(...islandsInRegion.flat());
      continue;
    }
    if (regionClues.some((clue) => region.length < clue)) {
      // 足りない庭がどこまでかを読めるよう、閉じた所の空白と印も返す。広さの足りるほかの数字の庭は返さない。
      const fittingIslandCells = new Set(
        islandsInRegion
          .filter((island) => {
            const islandClues = reader.listClues(island);
            return (
              islandClues.length > 0 &&
              islandClues.every((clue) => clue <= region.length)
            );
          })
          .flat(),
      );
      undersizedIslandCells.push(
        ...region.filter((cellIndex) => !fittingIslandCells.has(cellIndex)),
      );
    }
  }

  return {
    seaBlockCorners: findSeaBlockCorners(board, reader.isSea),
    crowdedIslandCells: sortCells(crowdedIslandCells),
    oversizedIslandCells: sortCells(oversizedIslandCells),
    undersizedIslandCells: sortCells(undersizedIslandCells),
    numberlessIslandCells: sortCells(numberlessIslandCells),
    isolatedSeaCells: findIsolatedSeaCells(board, reader, closedIslandCells),
  };
}

export function hasNurikabeRuleViolation(
  violations: NurikabeRuleViolations,
): boolean {
  return Object.values(violations).some((cells) => cells.length > 0);
}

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

export function findNurikabeClosedIslandClueCells(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
): number[] {
  const reader = createCellReader(clueGrid, board);
  const closedClueCells = listNurikabeComponents(
    board.width,
    board.height,
    (cellIndex) => !reader.isSea(cellIndex),
  ).flatMap(function findClosedIslandClue(region) {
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
  return sortCells(closedClueCells);
}

export function isNurikabeSolved(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
): boolean {
  const { isSea, listClues } = createCellReader(clueGrid, board);
  const { width, height } = board;
  const islandsHoldOneMatchingClue = listNurikabeComponents(
    width,
    height,
    (cellIndex) => !isSea(cellIndex),
  ).every((island) => {
    const islandClues = listClues(island);
    return islandClues.length === 1 && islandClues[0] === island.length;
  });
  return (
    islandsHoldOneMatchingClue &&
    listNurikabeComponents(width, height, isSea).length <= 1 &&
    findSeaBlockCorners(board, isSea).length === 0
  );
}
