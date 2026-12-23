/** 読みと解探索のための盤面の形。マスは行優先の番号、辺は隣り合う2マスの間。 */
export type LineConnectReadingGrid = {
  width: number;
  height: number;
  cellCount: number;
  edgeCount: number;
  /** 辺の両端。番号の小さいマスが `edgeStarts`。 */
  edgeStarts: Uint8Array;
  edgeEnds: Uint8Array;
  /** マスごとに4つずつ、上・左・右・下の順に詰めた辺と、その先のマス。無い分は {@link NO_EDGE}。 */
  cellEdges: Int16Array;
  cellNeighbors: Int16Array;
};

export const NO_EDGE = -1;

export const CELL_EDGE_SLOTS = 4;

const gridsBySize = new Map<string, LineConnectReadingGrid>();

export function getLineConnectReadingGrid(
  width: number,
  height: number,
): LineConnectReadingGrid {
  const key = `${width}x${height}`;
  const cached = gridsBySize.get(key);
  if (cached) {
    return cached;
  }
  const grid = createReadingGrid(width, height);
  gridsBySize.set(key, grid);
  return grid;
}

function createReadingGrid(
  width: number,
  height: number,
): LineConnectReadingGrid {
  const cellCount = width * height;
  const edges: [number, number][] = [];
  const incident = Array.from(
    { length: cellCount },
    () => [] as { edge: number; neighbor: number }[],
  );
  function addEdge(start: number, end: number): void {
    incident[start]!.push({ edge: edges.length, neighbor: end });
    incident[end]!.push({ edge: edges.length, neighbor: start });
    edges.push([start, end]);
  }
  for (let cell = 0; cell < cellCount; cell += 1) {
    if ((cell % width) + 1 < width) {
      addEdge(cell, cell + 1);
    }
    if (cell + width < cellCount) {
      addEdge(cell, cell + width);
    }
  }
  const cellEdges = new Int16Array(cellCount * CELL_EDGE_SLOTS).fill(NO_EDGE);
  const cellNeighbors = new Int16Array(cellCount * CELL_EDGE_SLOTS).fill(
    NO_EDGE,
  );
  for (const [cell, slots] of incident.entries()) {
    for (const [slot, { edge, neighbor }] of slots.entries()) {
      cellEdges[cell * CELL_EDGE_SLOTS + slot] = edge;
      cellNeighbors[cell * CELL_EDGE_SLOTS + slot] = neighbor;
    }
  }
  return {
    width,
    height,
    cellCount,
    edgeCount: edges.length,
    edgeStarts: Uint8Array.from(edges, ([start]) => start),
    edgeEnds: Uint8Array.from(edges, ([, end]) => end),
    cellEdges,
    cellNeighbors,
  };
}

export function listReadingGridNeighbors(
  { cellNeighbors }: LineConnectReadingGrid,
  cell: number,
): number[] {
  return Array.from(
    cellNeighbors.subarray(
      cell * CELL_EDGE_SLOTS,
      (cell + 1) * CELL_EDGE_SLOTS,
    ),
  ).filter((neighbor) => neighbor !== NO_EDGE);
}

/** 線（マスの並び）の通る辺を 1、ほかを 0 にした配列。 */
export function markLineEdges(
  grid: LineConnectReadingGrid,
  lines: readonly (readonly number[])[],
): Uint8Array {
  const marked = new Uint8Array(grid.edgeCount);
  for (const line of lines) {
    for (let index = 1; index < line.length; index += 1) {
      marked[findReadingGridEdge(grid, line[index - 1]!, line[index]!)] = 1;
    }
  }
  return marked;
}

export function findReadingGridEdge(
  { cellEdges, cellNeighbors }: LineConnectReadingGrid,
  from: number,
  to: number,
): number {
  for (let slot = 0; slot < CELL_EDGE_SLOTS; slot += 1) {
    const index = from * CELL_EDGE_SLOTS + slot;
    if (cellNeighbors[index] === to) {
      return cellEdges[index]!;
    }
  }
  throw new RangeError(`Cells ${from} and ${to} are not adjacent`);
}
