import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";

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

/** クッキーの縁の波が、マスの境から張り出す深さ（1マスを 1 とした長さ）。 */
export const COOKIE_WAVE_DEPTH_CELLS = 0.045;
/** 1マスの辺に並べる波の数。整数にすると、どちらの向きになぞっても同じ波になる。 */
const WAVES_PER_CELL = 3;
const SAMPLES_PER_CELL = 36;
/** 曲がり角の丸みに使う、辺の両端の長さ。 */
const CORNER_CELLS = 0.14;
/** 曲がり角へ向けて波を静める長さ。 */
const WAVE_FADE_CELLS = 0.12;

function smoothStep(value: number): number {
  const ratio = Math.min(1, Math.max(0, value));
  return ratio * ratio * (3 - 2 * ratio);
}

/**
 * 型抜きの菓子の縁。どのマスの辺にも同じ波を付け、どの形をどう回しても隣の縁とすき間なくかみ合わせる。曲がる所は、波を静めてから
 * 丸みでつなぐ。
 */
export function createCookieOutlinePath(
  cells: readonly PackingPuzzleCell[],
): string {
  return listCellCornerLoops(cells)
    .map((loop) => {
      const sides = loop.map((from, index) => {
        const to = loop[(index + 1) % loop.length]!;
        return { from, along: [to[0] - from[0], to[1] - from[1]] as const };
      });
      function turnsAt(index: number) {
        const { along } = sides[index % sides.length]!;
        const previous = sides.at((index % sides.length) - 1)!.along;
        return along[0] !== previous[0] || along[1] !== previous[1];
      }
      /** 辺を `ratio` だけ進んだ所の、波に乗った点。 */
      function pointAt(index: number, ratio: number) {
        const sideIndex = index % sides.length;
        const {
          from: [x, y],
          along: [alongX, alongY],
        } = sides[sideIndex]!;
        const fadeIn = turnsAt(sideIndex)
          ? smoothStep((ratio - WAVE_FADE_CELLS) / WAVE_FADE_CELLS)
          : 1;
        const fadeOut = turnsAt(sideIndex + 1)
          ? smoothStep((1 - WAVE_FADE_CELLS - ratio) / WAVE_FADE_CELLS)
          : 1;
        const outward =
          COOKIE_WAVE_DEPTH_CELLS *
          Math.sin(2 * Math.PI * WAVES_PER_CELL * ratio) *
          fadeIn *
          fadeOut;
        return formatPoint([
          x + alongX * ratio + alongY * outward,
          y + alongY * ratio - alongX * outward,
        ]);
      }
      const lines = sides.map((_, index) => {
        const start = turnsAt(index) ? CORNER_CELLS : 0;
        const end = turnsAt(index + 1) ? 1 - CORNER_CELLS : 1;
        const samples = Array.from(
          { length: SAMPLES_PER_CELL - 1 },
          (_, sample) => (sample + 1) / SAMPLES_PER_CELL,
        ).filter((ratio) => ratio > start && ratio < end);
        const line = [...samples, end]
          .map((ratio) => `L${pointAt(index, ratio)}`)
          .join("");
        const corner = sides[(index + 1) % sides.length]!.from;
        return turnsAt(index + 1)
          ? `${line}Q${formatPoint(corner)} ${pointAt(index + 1, CORNER_CELLS)}`
          : line;
      });
      return `M${pointAt(0, turnsAt(0) ? CORNER_CELLS : 0)}${lines.join("")}Z`;
    })
    .join("");
}
