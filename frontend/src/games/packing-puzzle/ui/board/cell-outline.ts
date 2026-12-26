import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";

/** 隣のピースとの境目が分かるように、ピースの面をマスの境から縮める長さ（1マスを 1 とした長さ）。 */
export const PIECE_FACE_INSET_CELLS = 0.035;

/** 座標はどれも1マスを 1 とする。 */
type OutlinePoint = readonly [x: number, y: number];

function getPointKey([x, y]: OutlinePoint): string {
  return `${x},${y}`;
}

/** 占めるマスの外周の、マスの角の並び。外周は時計回りで、穴の周りは反時計回りになる。 */
function listCellCornerLoops(
  cells: readonly PackingPuzzleCell[],
): OutlinePoint[][] {
  // マスごとの4辺を時計回りに集め、隣のマスと共有する辺を除くと外周が残る。
  const occupied = new Set(cells.map(({ row, column }) => `${row},${column}`));
  const edges = cells.flatMap(({ row, column }) => {
    const topLeft: OutlinePoint = [column, row];
    const topRight: OutlinePoint = [column + 1, row];
    const bottomRight: OutlinePoint = [column + 1, row + 1];
    const bottomLeft: OutlinePoint = [column, row + 1];
    return (
      [
        [topLeft, topRight, `${row - 1},${column}`],
        [topRight, bottomRight, `${row},${column + 1}`],
        [bottomRight, bottomLeft, `${row + 1},${column}`],
        [bottomLeft, topLeft, `${row},${column - 1}`],
      ] as const
    ).flatMap(([from, to, neighborKey]) =>
      occupied.has(neighborKey) ? [] : [{ from, to }],
    );
  });

  const remaining = new Set(edges);
  const loops: OutlinePoint[][] = [];
  for (const start of edges) {
    if (!remaining.has(start)) {
      continue;
    }
    const loop: OutlinePoint[] = [];
    let edge = start;
    while (remaining.has(edge)) {
      remaining.delete(edge);
      loop.push(edge.from);
      const { from, to } = edge;
      const nextEdges = [...remaining].filter(
        (next) => getPointKey(next.from) === getPointKey(to),
      );
      // 角だけで触れるマスの所では2本が続くので、同じマスを回る側（右へ曲がる側）をたどる。
      edge =
        nextEdges.find(
          (next) =>
            next.to[0] - next.from[0] === from[1] - to[1] &&
            next.to[1] - next.from[1] === to[0] - from[0],
        ) ??
        nextEdges[0] ??
        start;
    }
    loops.push(loop);
  }
  return loops;
}

/** 占めるマスの外周を `inset` だけ内側へずらした、曲がり角の並び。 */
function listOutlineLoops(
  cells: readonly PackingPuzzleCell[],
  inset: number,
): OutlinePoint[][] {
  // 向きの変わる所だけを残し、前後の辺の内側（進む向きの右手）へずらす。
  return listCellCornerLoops(cells).map((loop) =>
    loop.flatMap(([x, y], index): OutlinePoint[] => {
      const [previousX, previousY] = loop.at(index - 1)!;
      const [nextX, nextY] = loop[(index + 1) % loop.length]!;
      const incoming = [x - previousX, y - previousY] as const;
      const outgoing = [nextX - x, nextY - y] as const;
      return incoming[0] === outgoing[0] && incoming[1] === outgoing[1]
        ? []
        : [
            [
              x - inset * (incoming[1] + outgoing[1]),
              y + inset * (incoming[0] + outgoing[0]),
            ],
          ];
    }),
  );
}

function formatLength(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

function formatPoint([x, y]: OutlinePoint): string {
  return `${formatLength(x)} ${formatLength(y)}`;
}

export function createStraightOutlinePath(
  cells: readonly PackingPuzzleCell[],
  inset: number,
): string {
  return listOutlineLoops(cells, inset)
    .map((loop) => `M${loop.map(formatPoint).join("L")}Z`)
    .join("");
}
