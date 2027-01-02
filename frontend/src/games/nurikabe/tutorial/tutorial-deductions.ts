import {
  listNurikabeBlockCells,
  listNurikabeBlockCorners,
  listNurikabeNeighbors,
  type NurikabeBoard,
  type NurikabeCell,
  type NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";
import { listNurikabeComponents } from "@/games/nurikabe/puzzle/rules";

export type NurikabeTutorialReading =
  | "size"
  | "between"
  | "connected"
  | "reach"
  | "block"
  | "growth";

export type NurikabeTutorialDeduction = {
  cellIndex: number;
  cell: Exclude<NurikabeCell, "blank">;
  reading: NurikabeTutorialReading;
  reasonCellIndices: readonly number[];
};

type Island = { cells: readonly number[]; clue: number | null };

type ReadBoard = {
  clueGrid: NurikabeClueGrid;
  cells: readonly NurikabeCell[];
  islands: readonly Island[];
};

function listGroups(
  { width, height }: NurikabeClueGrid,
  cells: readonly NurikabeCell[],
  kind: NurikabeCell,
): number[][] {
  return listNurikabeComponents(
    width,
    height,
    (cellIndex) => cells[cellIndex] === kind,
  );
}

function readBoard(
  clueGrid: NurikabeClueGrid,
  { cells }: NurikabeBoard,
): ReadBoard {
  return {
    clueGrid,
    cells,
    islands: listGroups(clueGrid, cells, "island").map((group) => ({
      cells: group,
      clue:
        group
          .map((cell) => clueGrid.clues[cell] ?? null)
          .find((clue) => clue !== null) ?? null,
    })),
  };
}

function listBlanksAround(
  { clueGrid: { width, height }, cells }: ReadBoard,
  group: readonly number[],
): number[] {
  return [
    ...new Set(
      group.flatMap((cell) => listNurikabeNeighbors(width, height, cell)),
    ),
  ].filter((cell) => cells[cell] === "blank");
}

function listTouchingNumberedIslands(board: ReadBoard, cell: number): Island[] {
  const { width, height } = board.clueGrid;
  const neighbors = listNurikabeNeighbors(width, height, cell);
  return board.islands.filter(
    ({ cells, clue }) =>
      clue !== null && neighbors.some((neighbor) => cells.includes(neighbor)),
  );
}

/** 庭のマスから、足りない数だけ縦横に進んで着く空白を集める。数字から離れた庭の印も、庭をつなげて通れる。 */
function listReachableBlanks(board: ReadBoard, island: Island): number[] {
  const { clueGrid, cells, islands } = board;
  const { width, height } = clueGrid;
  const passableCells = new Set([
    ...cells.flatMap((cell, cellIndex) =>
      cell === "blank" ? [cellIndex] : [],
    ),
    ...islands.flatMap((other) => (other.clue === null ? other.cells : [])),
  ]);
  const reachable = new Set<number>();
  let frontier = [...island.cells];
  const spareCount = (island.clue ?? 0) - island.cells.length;
  for (let distance = 0; distance < spareCount; distance += 1) {
    frontier = frontier
      .flatMap((cell) => listNurikabeNeighbors(width, height, cell))
      .filter((cell) => passableCells.has(cell) && !reachable.has(cell));
    for (const cell of frontier) {
      reachable.add(cell);
    }
  }
  return [...reachable].filter((cell) => cells[cell] === "blank");
}

function deduceSeaCells(board: ReadBoard): NurikabeTutorialDeduction[] {
  const { clueGrid, cells, islands } = board;
  const blanks = cells.flatMap((cell, cellIndex) =>
    cell === "blank" ? [cellIndex] : [],
  );
  const numberedIslands = islands.filter(({ clue }) => clue !== null);
  const bySize = numberedIslands
    .filter((island) => island.cells.length === island.clue)
    .flatMap((island) =>
      listBlanksAround(board, island.cells).map((cellIndex) => ({
        cellIndex,
        reading: "size" as const,
        reasonCellIndices: island.cells,
      })),
    );
  const between = blanks.flatMap((cellIndex) => {
    const touching = listTouchingNumberedIslands(board, cellIndex);
    return touching.length > 1
      ? [
          {
            cellIndex,
            reading: "between" as const,
            reasonCellIndices: touching.flatMap((island) => island.cells),
          },
        ]
      : [];
  });
  const seaGroups = listGroups(clueGrid, cells, "sea");
  const connected =
    seaGroups.length < 2
      ? []
      : seaGroups.flatMap((group) => {
          const [exit, ...otherExits] = listBlanksAround(board, group);
          return exit !== undefined && otherExits.length === 0
            ? [
                {
                  cellIndex: exit,
                  reading: "connected" as const,
                  reasonCellIndices: group,
                },
              ]
            : [];
        });
  const reachable = new Set(
    numberedIslands.flatMap((island) => listReachableBlanks(board, island)),
  );
  const outOfReach = blanks
    .filter((cellIndex) => !reachable.has(cellIndex))
    .map((cellIndex) => ({
      cellIndex,
      reading: "reach" as const,
      reasonCellIndices: [
        ...numberedIslands.flatMap((island) => island.cells),
        ...reachable,
      ],
    }));
  // どちらの読みでも決まるマスは、2つの庭がつながることを理由に示す。
  return [...between, ...bySize, ...connected, ...outOfReach].map(
    (deduction) => ({ ...deduction, cell: "sea" }),
  );
}

function deduceIslandCells(board: ReadBoard): NurikabeTutorialDeduction[] {
  const { clueGrid, cells, islands } = board;
  const { width, height } = clueGrid;
  const closingBlock = listNurikabeBlockCorners(width, height).flatMap(
    (corner) => {
      const block = listNurikabeBlockCells(width, corner);
      const [blank, ...others] = block.filter((cell) => cells[cell] !== "sea");
      return blank !== undefined &&
        others.length === 0 &&
        cells[blank] === "blank"
        ? [
            {
              cellIndex: blank,
              reading: "block" as const,
              reasonCellIndices: block.filter((cell) => cell !== blank),
            },
          ]
        : [];
    },
  );
  const onlyGrowth = islands
    .filter(({ cells: own, clue }) => clue === null || own.length < clue)
    .flatMap((island) => {
      const [growth, ...otherGrowths] = listBlanksAround(board, island.cells);
      return growth !== undefined && otherGrowths.length === 0
        ? [
            {
              cellIndex: growth,
              reading: "growth" as const,
              reasonCellIndices: island.cells,
            },
          ]
        : [];
    });
  return [...closingBlock, ...onlyGrowth].map((deduction) => ({
    ...deduction,
    cell: "island",
  }));
}

/**
 * 画面に見えている盤面だけから、1つの読みで決まるマスを並べる。
 * 塗るマスを先に並べ、庭として残ると決まるマスは、塗るマスが決まらないときに読む。
 */
export function deduceNurikabeTutorialCells(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
): NurikabeTutorialDeduction[] {
  const read = readBoard(clueGrid, board);
  return [...deduceSeaCells(read), ...deduceIslandCells(read)];
}

export function listNurikabeTutorialReachingClues(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  cellIndex: number,
): number[] {
  const read = readBoard(clueGrid, board);
  return read.islands.flatMap((island) =>
    island.clue !== null &&
    listReachableBlanks(read, island).includes(cellIndex)
      ? [island.clue]
      : [],
  );
}
