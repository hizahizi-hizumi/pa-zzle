/**
 * 読むモデルと生成が使う盤の幾何。隣のマスは上・下・左・右の順に並べ、2×2 のまとまりは左上のマスの行優先で並べる。
 * 形の数え上げの順番と打ち切りの量がこの並びで決まるので、並びを変えない。
 */
export type NurikabeGrid = {
  width: number;
  height: number;
  cellCount: number;
  neighbors: readonly (readonly number[])[];
  blocks: readonly (readonly [number, number, number, number])[];
  /** マスを含む2×2 のまとまりの番号。 */
  cellBlocks: readonly (readonly number[])[];
};

const gridCache = new Map<string, NurikabeGrid>();

function createGrid(width: number, height: number): NurikabeGrid {
  const cellCount = width * height;
  const neighbors = Array.from({ length: cellCount }, (_, cell) => {
    const row = Math.floor(cell / width);
    const column = cell % width;
    const list: number[] = [];
    if (row > 0) list.push(cell - width);
    if (row < height - 1) list.push(cell + width);
    if (column > 0) list.push(cell - 1);
    if (column < width - 1) list.push(cell + 1);
    return list;
  });
  const blocks: [number, number, number, number][] = [];
  for (let row = 0; row < height - 1; row += 1) {
    for (let column = 0; column < width - 1; column += 1) {
      const corner = row * width + column;
      blocks.push([corner, corner + 1, corner + width, corner + width + 1]);
    }
  }
  const cellBlocks: number[][] = Array.from({ length: cellCount }, () => []);
  blocks.forEach((block, blockIndex) => {
    for (const cell of block) {
      cellBlocks[cell]?.push(blockIndex);
    }
  });
  return { width, height, cellCount, neighbors, blocks, cellBlocks };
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
