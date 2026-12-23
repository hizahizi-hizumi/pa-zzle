import {
  areLoopPuzzleReadingCluesMatched,
  CROSS,
  countMarks,
  LINE,
  type LoopPuzzleReadingFindings,
  type LoopPuzzleReadingMarks,
  UNDECIDED,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import type { LoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";

/**
 * 角の定石で、角を通る線の本数を斜め隣の数字へ伝える回数。
 * - `neighbor`: 1回。斜めに並ぶ数字までを読む。
 * - `chain`: 伝わらなくなるまで。斜めに続く数字をいくつでもたどる。
 */
export type LoopPuzzleCornerReach = "neighbor" | "chain";

const passCountByReach = {
  neighbor: 1,
  chain: 99,
} as const satisfies Record<LoopPuzzleCornerReach, number>;

const cornerCount = 4;
const sideCount = 4;
/** 角の2辺に入る線の本数 0・1・2 のどれも許す。許す本数は、本数を桁とする2進の数で表す。 */
const anyCount = 0b111;

/** 線にする辺（上・右・下・左を桁とする2進の数）ごとの、左上・右上・右下・左下の角に入る線の本数。 */
const cornerCountsByLines = Array.from(
  { length: 1 << sideCount },
  (_, lines) => {
    const [top, right, bottom, left] = [0, 1, 2, 3].map(
      (side) => (lines >> side) & 1,
    ) as [number, number, number, number];
    return [top + left, top + right, bottom + right, bottom + left] as const;
  },
);

function countBits(value: number): number {
  let count = 0;
  for (let rest = value; rest > 0; rest >>= 1) {
    count += rest & 1;
  }
  return count;
}

type ClueReading = {
  lines: number;
  crosses: number;
  cornerCounts: readonly number[];
} | null;

const clueReadings = new Map<number, ClueReading>();

/** 数字1つについて、角ごとの許す本数に合う線の置き方の全部に共通することを読む。合う置き方が無ければ `null`。 */
function readClueAlone(
  clue: number,
  lines: number,
  crosses: number,
  cornerCounts: readonly number[],
): ClueReading {
  const key = cornerCounts.reduce(
    (joined, counts) => (joined << 3) | counts,
    (((clue << sideCount) | lines) << sideCount) | crosses,
  );
  const known = clueReadings.get(key);
  if (known !== undefined) {
    return known;
  }
  const allSides = (1 << sideCount) - 1;
  let always = allSides;
  let sometimes = 0;
  const seenCounts = [0, 0, 0, 0];
  let possible = false;
  for (let placed = 0; placed <= allSides; placed += 1) {
    const counts = cornerCountsByLines[placed]!;
    if (
      countBits(placed) === clue &&
      (placed & crosses) === 0 &&
      (lines & ~placed) === 0 &&
      counts.every((count, corner) => (cornerCounts[corner]! >> count) & 1)
    ) {
      possible = true;
      always &= placed;
      sometimes |= placed;
      counts.forEach((count, corner) => {
        seenCounts[corner]! |= 1 << count;
      });
    }
  }
  const reading = possible
    ? {
        lines: always & ~lines,
        crosses: allSides & ~sometimes & ~crosses,
        cornerCounts: seenCounts,
      }
    : null;
  clueReadings.set(key, reading);
  return reading;
}

/** 点を通る線は0本か2本なので、角の外側の線と未定の辺から、内側に入れる本数を求める。 */
function limitCornerCounts(
  outerLineCount: number,
  outerUndecidedCount: number,
): number {
  let counts = 0;
  for (let inner = 0; inner <= 2; inner += 1) {
    for (let added = 0; added <= outerUndecidedCount; added += 1) {
      const total = inner + outerLineCount + added;
      if (total === 0 || total === 2) {
        counts |= 1 << inner;
      }
    }
  }
  return counts;
}

/** 斜め隣の角に入る本数から、点を挟んだこちらの角に入れる本数を求める。 */
function oppositeCornerCounts(counts: number): number {
  return (
    ((counts & 0b001) !== 0 ? 0b101 : 0) |
    ((counts & 0b010) !== 0 ? 0b010 : 0) |
    ((counts & 0b100) !== 0 ? 0b001 : 0)
  );
}

function findAdjacentThrees(
  board: LoopPuzzleReadingBoard,
  lines: Set<number>,
  crosses: Set<number>,
): void {
  const { grid, clues } = board;
  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    if (clues[cell] !== 3) {
      continue;
    }
    const neighbors = [
      { side: 1, cell: cell + 1, exists: (cell + 1) % grid.columns !== 0 },
      {
        side: 2,
        cell: cell + grid.columns,
        exists: cell + grid.columns < grid.cellCount,
      },
    ];
    for (const neighbor of neighbors) {
      if (!neighbor.exists || clues[neighbor.cell] !== 3) {
        continue;
      }
      const edges = grid.units[cell]!;
      const neighborEdges = grid.units[neighbor.cell]!;
      const shared = edges[neighbor.side]!;
      const around: LoopPuzzleReadingMarks = new Uint8Array(grid.edgeCount);
      for (const edge of [...edges, ...neighborEdges]) {
        around[edge] = edge === shared ? UNDECIDED : LINE;
      }
      // 2つの 3 だけを囲む輪で全部の数字が合うなら、間の辺に線が入らない。
      if (areLoopPuzzleReadingCluesMatched(board, around)) {
        continue;
      }
      lines.add(shared);
      lines.add(edges[(neighbor.side + 2) % sideCount]!);
      lines.add(neighborEdges[neighbor.side]!);
      for (const dot of grid.dotsByEdge[shared]!) {
        for (const edge of grid.edgesByDot[dot]!) {
          if (!edges.includes(edge) && !neighborEdges.includes(edge)) {
            crosses.add(edge);
          }
        }
      }
    }
  }
}

/**
 * 隣り合う 1 と 3。間の辺の端の点から外へ向かう辺が × か盤の外なら、間の辺が線でも × でも、
 * その点に着く 3 の辺は線、その点に着かない 1 の辺は × になる。
 */
function findOnesBesideThrees(
  { grid, clues }: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  lines: Set<number>,
  crosses: Set<number>,
): void {
  grid.sidesByEdge.forEach(([first, second], shared) => {
    if (first === grid.outsideCell || second === grid.outsideCell) {
      return;
    }
    const [one, three] = clues[first] === 1 ? [first, second] : [second, first];
    if (clues[one] !== 1 || clues[three] !== 3) {
      return;
    }
    const oneEdges = grid.units[one]!;
    const threeEdges = grid.units[three]!;
    for (const dot of grid.dotsByEdge[shared]!) {
      const dotEdges = grid.edgesByDot[dot]!;
      const isClosed = dotEdges.every(
        (edge) =>
          oneEdges.includes(edge) ||
          threeEdges.includes(edge) ||
          marks[edge] === CROSS,
      );
      if (!isClosed) {
        continue;
      }
      for (const edge of threeEdges) {
        if (edge !== shared && dotEdges.includes(edge)) {
          lines.add(edge);
        }
      }
      for (const edge of oneEdges) {
        if (!dotEdges.includes(edge)) {
          crosses.add(edge);
        }
      }
    }
  });
}

/**
 * 角の定石。数字の角の2辺に線が何本入れるかを、角の外側の辺と斜め隣の数字から絞る。
 * 盤の角の 1・3、線が入ってくる 3・1、斜めに並ぶ 3、隣り合う 3、端で隣り合う 1 と 3 が入る。行き詰まりなら `null`。
 */
export function readLoopPuzzleCorners(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  reach: LoopPuzzleCornerReach,
): LoopPuzzleReadingFindings | null {
  const { grid, clues } = board;
  const passCount = passCountByReach[reach];
  const lines = new Set<number>();
  const crosses = new Set<number>();
  let cornerCountsByCell = new Map<number, readonly number[]>();
  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    if (clues[cell]! >= 0) {
      cornerCountsByCell.set(
        cell,
        grid.cornersByCell[cell]!.map(({ outerEdges }) =>
          limitCornerCounts(
            countMarks(marks, outerEdges, LINE),
            countMarks(marks, outerEdges, UNDECIDED),
          ),
        ),
      );
    }
  }
  findAdjacentThrees(board, lines, crosses);
  findOnesBesideThrees(board, marks, lines, crosses);

  for (let pass = 0; pass <= passCount; pass += 1) {
    const readings = new Map<number, readonly number[]>();
    for (const [cell, cornerCounts] of cornerCountsByCell) {
      const edges = grid.units[cell]!;
      let lineSides = 0;
      let crossSides = 0;
      edges.forEach((edge, side) => {
        lineSides |= marks[edge] === LINE ? 1 << side : 0;
        crossSides |= marks[edge] === CROSS ? 1 << side : 0;
      });
      const reading = readClueAlone(
        clues[cell]!,
        lineSides,
        crossSides,
        cornerCounts,
      );
      if (reading === null) {
        return null;
      }
      readings.set(cell, reading.cornerCounts);
      edges.forEach((edge, side) => {
        if ((reading.lines >> side) & 1) {
          lines.add(edge);
        }
        if ((reading.crosses >> side) & 1) {
          crosses.add(edge);
        }
      });
      for (let corner = 0; corner < cornerCount; corner += 1) {
        readOuterEdges(
          marks,
          grid.cornersByCell[cell]![corner]!.outerEdges,
          reading.cornerCounts[corner]!,
          lines,
          crosses,
        );
      }
    }
    if (pass === passCount) {
      break;
    }
    let changed = false;
    const nextCounts = new Map<number, readonly number[]>();
    for (const [cell, cornerCounts] of cornerCountsByCell) {
      const next = grid.cornersByCell[cell]!.map(
        ({ diagonalCell, diagonalCorner }, corner) =>
          readings.get(cell)![corner]! &
          oppositeCornerLimit(readings.get(diagonalCell), diagonalCorner),
      );
      changed ||= next.some(
        (counts, corner) => counts !== cornerCounts[corner],
      );
      nextCounts.set(cell, next);
    }
    if (!changed) {
      break;
    }
    cornerCountsByCell = nextCounts;
  }
  return { lines: [...lines], crosses: [...crosses] };
}

function oppositeCornerLimit(
  diagonalCounts: readonly number[] | undefined,
  diagonalCorner: number,
): number {
  return diagonalCounts === undefined
    ? anyCount
    : oppositeCornerCounts(diagonalCounts[diagonalCorner]!);
}

/** 角に入る線の本数が絞れたら、角の外側の未定の辺が全部線か全部 × かを読む。 */
function readOuterEdges(
  marks: LoopPuzzleReadingMarks,
  outerEdges: readonly number[],
  innerCounts: number,
  lines: Set<number>,
  crosses: Set<number>,
): void {
  const undecided = outerEdges.filter((edge) => marks[edge] === UNDECIDED);
  if (undecided.length === 0) {
    return;
  }
  const outerLineCount = countMarks(marks, outerEdges, LINE);
  const addedCounts = new Set<number>();
  for (let inner = 0; inner <= 2; inner += 1) {
    if (((innerCounts >> inner) & 1) === 0) {
      continue;
    }
    for (let added = 0; added <= undecided.length; added += 1) {
      const total = inner + outerLineCount + added;
      if (total === 0 || total === 2) {
        addedCounts.add(added);
      }
    }
  }
  if (addedCounts.size !== 1) {
    return;
  }
  const target = addedCounts.has(0)
    ? crosses
    : addedCounts.has(undecided.length)
      ? lines
      : null;
  for (const edge of target === null ? [] : undecided) {
    target?.add(edge);
  }
}
