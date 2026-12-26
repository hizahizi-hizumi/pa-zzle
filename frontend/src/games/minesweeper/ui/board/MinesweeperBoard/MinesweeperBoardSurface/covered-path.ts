type Point = readonly [x: number, y: number];

function isSamePoint(left: Point, right: Point): boolean {
  return left[0] === right[0] && left[1] === right[1];
}

function listCoveredEdges(
  rows: number,
  columns: number,
  covered: (row: number, column: number) => boolean,
): Map<string, Point[]> {
  // 盤の端に縁を引かないよう、端のマスの伏せ方を盤の外の1マスまで延ばし、縁を盤の外へ出す。
  function isCoveredAround(row: number, column: number): boolean {
    return (
      row >= -1 &&
      column >= -1 &&
      row <= rows &&
      column <= columns &&
      covered(
        Math.min(Math.max(row, 0), rows - 1),
        Math.min(Math.max(column, 0), columns - 1),
      )
    );
  }

  const nextPoints = new Map<string, Point[]>();
  function addEdge(from: Point, to: Point): void {
    const key = from.join();
    nextPoints.set(key, [...(nextPoints.get(key) ?? []), to]);
  }

  for (let row = -1; row <= rows; row += 1) {
    for (let column = -1; column <= columns; column += 1) {
      if (!isCoveredAround(row, column)) {
        continue;
      }
      if (!isCoveredAround(row - 1, column)) {
        addEdge([column, row], [column + 1, row]);
      }
      if (!isCoveredAround(row, column + 1)) {
        addEdge([column + 1, row], [column + 1, row + 1]);
      }
      if (!isCoveredAround(row + 1, column)) {
        addEdge([column + 1, row + 1], [column, row + 1]);
      }
      if (!isCoveredAround(row, column - 1)) {
        addEdge([column, row + 1], [column, row]);
      }
    }
  }
  return nextPoints;
}

function takeLoopCorners(
  start: Point,
  nextPoints: Map<string, Point[]>,
): Point[] {
  const corners: Point[] = [];
  let point = start;
  let direction: Point | null = null;
  do {
    const candidates = nextPoints.get(point.join())!;
    // 角どうしだけで触れる所では右へ曲がり、触れた2つのマスを別々の縁で囲む。
    const turning = candidates.findIndex(
      ([x, y]) =>
        direction !== null &&
        x - point[0] === -direction[1] &&
        y - point[1] === direction[0],
    );
    const [next] = candidates.splice(Math.max(turning, 0), 1);
    const nextDirection: Point = [next![0] - point[0], next![1] - point[1]];
    if (direction === null || !isSamePoint(direction, nextDirection)) {
      corners.push(point);
    }
    direction = nextDirection;
    point = next!;
  } while (!isSamePoint(point, start));
  return corners;
}

function describeLoop(corners: readonly Point[]): string {
  return `M${corners.map((corner) => corner.join(" ")).join("L")}z`;
}

/** 伏せたマスのまとまりごとに、外側をひと続きの縁で囲むパス。1マスの幅を1とする。 */
export function buildCoveredPath(
  rows: number,
  columns: number,
  covered: (row: number, column: number) => boolean,
): string {
  const nextPoints = listCoveredEdges(rows, columns, covered);
  let path = "";
  for (const [key, points] of nextPoints) {
    while (points.length > 0) {
      const [x, y] = key.split(",").map(Number);
      path += describeLoop(takeLoopCorners([x!, y!], nextPoints));
    }
  }
  return path;
}
