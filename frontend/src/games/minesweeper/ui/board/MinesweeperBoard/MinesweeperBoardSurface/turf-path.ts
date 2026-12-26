type Point = readonly [x: number, y: number];

/** 角の丸み。1マスの幅を1とした長さ。 */
const CORNER_RADIUS = 0.09;

function isSamePoint(left: Point, right: Point): boolean {
  return left[0] === right[0] && left[1] === right[1];
}

function listTurfEdges(
  rows: number,
  columns: number,
  covered: (row: number, column: number) => boolean,
): Map<string, Point[]> {
  // 盤の端に縁を引かないよう、端のマスの伏せ方を盤の外の1マスまで延ばし、縁を盤の外へ出す。
  function isTurf(row: number, column: number): boolean {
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
      if (!isTurf(row, column)) {
        continue;
      }
      if (!isTurf(row - 1, column)) {
        addEdge([column, row], [column + 1, row]);
      }
      if (!isTurf(row, column + 1)) {
        addEdge([column + 1, row], [column + 1, row + 1]);
      }
      if (!isTurf(row + 1, column)) {
        addEdge([column + 1, row + 1], [column, row + 1]);
      }
      if (!isTurf(row, column - 1)) {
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

function describeRoundedLoop(corners: readonly Point[]): string {
  function approach(corner: Point, other: Point): string {
    const [x, y] = corner;
    return `${x + Math.sign(other[0] - x) * CORNER_RADIUS} ${y + Math.sign(other[1] - y) * CORNER_RADIUS}`;
  }

  const commands = corners.map((corner, index) => {
    const previous = corners.at(index - 1)!;
    const next = corners[(index + 1) % corners.length]!;
    return `${index === 0 ? "M" : "L"}${approach(corner, previous)}Q${corner.join(" ")} ${approach(corner, next)}`;
  });
  return `${commands.join("")}z`;
}

/** 伏せたマスのまとまりごとに、外側をひと続きの縁で囲むパス。1マスの幅を1とする。 */
export function buildTurfPath(
  rows: number,
  columns: number,
  covered: (row: number, column: number) => boolean,
): string {
  const nextPoints = listTurfEdges(rows, columns, covered);
  let path = "";
  for (const [key, points] of nextPoints) {
    while (points.length > 0) {
      const [x, y] = key.split(",").map(Number);
      path += describeRoundedLoop(takeLoopCorners([x!, y!], nextPoints));
    }
  }
  return path;
}
