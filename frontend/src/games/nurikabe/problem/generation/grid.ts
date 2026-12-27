import {
  listNurikabeBlockCells,
  listNurikabeBlockCorners,
  listNurikabeNeighbors,
} from "@/games/nurikabe/puzzle/board";

/** 形を数える順番と打ち切りに当たるかが `neighbors`（上・下・左・右）と `blocks`（左上のマスの行優先）の並びで決まるので、並びを変えない。 */
export type NurikabeGrid = {
  width: number;
  height: number;
  cellCount: number;
  neighbors: readonly (readonly number[])[];
  blocks: readonly (readonly [number, number, number, number])[];
  blockIndicesByCell: readonly (readonly number[])[];
};

const gridCache = new Map<string, NurikabeGrid>();

function createGrid(width: number, height: number): NurikabeGrid {
  const cellCount = width * height;
  const neighbors = Array.from({ length: cellCount }, (_, cell) =>
    listNurikabeNeighbors(width, height, cell),
  );
  const blocks = listNurikabeBlockCorners(width, height).map((corner) =>
    listNurikabeBlockCells(width, corner),
  );
  const blockIndicesByCell: number[][] = Array.from(
    { length: cellCount },
    () => [],
  );
  blocks.forEach((block, blockIndex) => {
    for (const cell of block) {
      blockIndicesByCell[cell]?.push(blockIndex);
    }
  });
  return { width, height, cellCount, neighbors, blocks, blockIndicesByCell };
}

export function getNurikabeGrid(width: number, height: number): NurikabeGrid {
  const key = `${width}x${height}`;
  let grid = gridCache.get(key);
  if (!grid) {
    grid = createGrid(width, height);
    gridCache.set(key, grid);
  }
  return grid;
}
