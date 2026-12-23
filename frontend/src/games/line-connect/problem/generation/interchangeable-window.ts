import {
  findReadingGridEdge,
  type LineConnectReadingGrid,
} from "@/games/line-connect/problem/generation/reading-grid";

/**
 * 盤面の一部を切り取った小さな窓。`edges` の線の通り方をビットで表した番号が `interchangeable` で 1 なら、
 * 窓の外とのつながりを変えずに窓の中だけ引き替えられるので、その窓を含む完成形は答えが2通り以上になる。
 */
export type InterchangeableWindow = {
  edges: Int16Array;
  interchangeable: Uint8Array;
};

export type InterchangeableWindows = {
  windows: readonly InterchangeableWindow[];
  windowIndexesByEdge: readonly (readonly number[])[];
};

type WindowShape = {
  edges: readonly (readonly [number, number])[];
  interchangeable: Uint8Array;
};

const windowSizes = [
  [4, 2],
  [2, 4],
  [3, 3],
  [4, 3],
  [3, 4],
] as const;

const shapesBySize = new Map<string, WindowShape>();

const windowsByGrid = new WeakMap<
  LineConnectReadingGrid,
  InterchangeableWindows
>();

function getWindowShape(width: number, height: number): WindowShape {
  const key = `${width}x${height}`;
  const cached = shapesBySize.get(key);
  if (cached) {
    return cached;
  }
  const shape = createWindowShape(width, height);
  shapesBySize.set(key, shape);
  return shape;
}

function createWindowShape(width: number, height: number): WindowShape {
  const cellCount = width * height;
  const edges: [number, number][] = [];
  for (let cell = 0; cell < cellCount; cell += 1) {
    if ((cell % width) + 1 < width) {
      edges.push([cell, cell + 1]);
    }
    if (cell + width < cellCount) {
      edges.push([cell, cell + width]);
    }
  }
  const drawingsByConnection = new Map<string, number[]>();
  function collectDrawings(
    edge: number,
    degrees: readonly number[],
    oppositeEnds: readonly number[],
    drawing: number,
  ): void {
    if (edge === edges.length) {
      const key = degrees
        .map((degree, cell) =>
          degree === 1 ? `1-${oppositeEnds[cell]}` : String(degree),
        )
        .join(",");
      const drawings = drawingsByConnection.get(key);
      if (drawings) {
        drawings.push(drawing);
      } else {
        drawingsByConnection.set(key, [drawing]);
      }
      return;
    }
    collectDrawings(edge + 1, degrees, oppositeEnds, drawing);
    const [start, end] = edges[edge]!;
    if (
      degrees[start]! < 2 &&
      degrees[end]! < 2 &&
      oppositeEnds[start] !== end
    ) {
      const nextDegrees = [...degrees];
      nextDegrees[start]! += 1;
      nextDegrees[end]! += 1;
      const nextOppositeEnds = [...oppositeEnds];
      nextOppositeEnds[oppositeEnds[start]!] = oppositeEnds[end]!;
      nextOppositeEnds[oppositeEnds[end]!] = oppositeEnds[start]!;
      collectDrawings(
        edge + 1,
        nextDegrees,
        nextOppositeEnds,
        drawing | (1 << edge),
      );
    }
  }
  const cells = Array.from({ length: cellCount }, (_, cell) => cell);
  collectDrawings(
    0,
    cells.map(() => 0),
    cells,
    0,
  );
  const interchangeable = new Uint8Array(1 << edges.length);
  for (const drawings of drawingsByConnection.values()) {
    if (drawings.length > 1) {
      for (const drawing of drawings) {
        interchangeable[drawing] = 1;
      }
    }
  }
  return { edges, interchangeable };
}

export function getInterchangeableWindows(
  grid: LineConnectReadingGrid,
): InterchangeableWindows {
  const cached = windowsByGrid.get(grid);
  if (cached) {
    return cached;
  }
  const created = createInterchangeableWindows(grid);
  windowsByGrid.set(grid, created);
  return created;
}

function createInterchangeableWindows(
  grid: LineConnectReadingGrid,
): InterchangeableWindows {
  const windows: InterchangeableWindow[] = [];
  const windowIndexesByEdge = Array.from(
    { length: grid.edgeCount },
    () => [] as number[],
  );
  for (const [width, height] of windowSizes) {
    const shape = getWindowShape(width, height);
    for (let top = 0; top + height <= grid.height; top += 1) {
      for (let left = 0; left + width <= grid.width; left += 1) {
        function toCell(cellInWindow: number): number {
          const row = top + Math.floor(cellInWindow / width);
          return row * grid.width + left + (cellInWindow % width);
        }
        const edges = Int16Array.from(shape.edges, ([start, end]) =>
          findReadingGridEdge(grid, toCell(start), toCell(end)),
        );
        for (const edge of edges) {
          windowIndexesByEdge[edge]!.push(windows.length);
        }
        windows.push({ edges, interchangeable: shape.interchangeable });
      }
    }
  }
  return { windows, windowIndexesByEdge };
}
