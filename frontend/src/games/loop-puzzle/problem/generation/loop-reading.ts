import {
  areLoopPuzzleReadingCluesMatched,
  CROSS,
  countAllMarks,
  countMarks,
  LINE,
  type LoopPuzzleReadingMarks,
  UNDECIDED,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import type { LoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";

/** 1つのマスを囲む輪の、閉じる前の線の数。 */
export const SMALL_LOOP_PATH_LENGTH = 3;

type LinePath = { length: number; ends: readonly [number, number] };

/** `dot` から、`previousEdge` を除いた線を1つ進む。線が無ければ `null`。 */
function stepAlongLine(
  { grid }: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  dot: number,
  previousEdge: number,
): { dot: number; edge: number } | null {
  const edge = grid.edgesByDot[dot]!.find(
    (candidate) => candidate !== previousEdge && marks[candidate] === LINE,
  );
  if (edge === undefined) {
    return null;
  }
  const [from, to] = grid.dotsByEdge[edge]!;
  return { dot: from === dot ? to : from, edge };
}

/** 線をたどった1本ずつ。盤面に、枝分かれも閉じた輪も無いときに使う。 */
function listLinePaths(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
): LinePath[] {
  const { grid } = board;
  const seen = new Uint8Array(grid.edgeCount);
  const paths: LinePath[] = [];
  for (let first = 0; first < grid.edgeCount; first += 1) {
    if (marks[first] !== LINE || seen[first] === 1) {
      continue;
    }
    let length = 1;
    const ends: [number, number] = [...grid.dotsByEdge[first]!];
    for (const side of [0, 1] as const) {
      let step = stepAlongLine(board, marks, ends[side], first);
      while (step) {
        seen[step.edge] = 1;
        length += 1;
        ends[side] = step.dot;
        step = stepAlongLine(board, marks, step.dot, step.edge);
      }
    }
    paths.push({ length, ends });
  }
  return paths;
}

/**
 * - `read`: 両端をつなぐと輪が早く閉じるので × になる辺と、そのとき見た線の長さの最大。
 * - `solved`: `closingEdge` をつなぐと、全部の線が1つの輪になり、数字も合う。
 */
export type LoopPuzzleLoopReadingResult =
  | { status: "read"; crosses: readonly number[]; longestPathLength: number }
  | { status: "solved"; closingEdge: number };

/** 輪を早く閉じない読み。`maximumPathLength` より長い線は見ない。 */
export function readLoopPuzzleEarlyLoops(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  maximumPathLength: number = Number.POSITIVE_INFINITY,
): LoopPuzzleLoopReadingResult {
  const { grid } = board;
  const lineCount = countAllMarks(marks, LINE);
  const crosses: number[] = [];
  let longestPathLength = 0;
  for (const { length, ends } of listLinePaths(board, marks)) {
    const [start, end] = ends;
    const closingEdge = grid.edgesByDot[start]!.find(
      (edge) =>
        marks[edge] === UNDECIDED && grid.edgesByDot[end]!.includes(edge),
    );
    if (closingEdge === undefined || length === 1) {
      continue;
    }
    if (
      length === lineCount &&
      areCluesMatchedWithLine(board, marks, closingEdge)
    ) {
      return { status: "solved", closingEdge };
    }
    if (length <= maximumPathLength) {
      crosses.push(closingEdge);
      longestPathLength = Math.max(longestPathLength, length);
    }
  }
  return { status: "read", crosses, longestPathLength };
}

function areCluesMatchedWithLine(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  edge: number,
): boolean {
  const closed = marks.slice();
  closed[edge] = LINE;
  return areLoopPuzzleReadingCluesMatched(board, closed);
}

/** マスの角の順（左上・右上・右下・左下）に、その角で出会うマスの辺（上・右・下・左の順の番号）。 */
const sidesByCorner = [
  [0, 3],
  [0, 1],
  [2, 1],
  [2, 3],
] as const;

/**
 * 1マスを囲むだけの輪を、線が引かれる前に見つける読み。
 * マスの角で、外へ向かう辺が全部 × なら、角の2辺は両方線か両方 ×。残りの未定の辺がそうしてひと続きになっているマスでは、
 * 1本引くと4辺が全部線になって輪が閉じるので、全部 × になる。
 */
export function readLoopPuzzleLinkedCells(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
): number[] {
  const { grid } = board;
  const crosses: number[] = [];
  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    const edges = grid.units[cell]!;
    const undecidedSides = [0, 1, 2, 3].filter(
      (side) => marks[edges[side]!] === UNDECIDED,
    );
    if (
      undecidedSides.length < 2 ||
      edges.some((edge) => marks[edge] === CROSS)
    ) {
      continue;
    }
    const linkedCorners = sidesByCorner.filter(
      ([first, second], corner) =>
        marks[edges[first]!] === UNDECIDED &&
        marks[edges[second]!] === UNDECIDED &&
        grid.cornersByCell[cell]![corner]!.outerEdges.every(
          (edge) => marks[edge] === CROSS,
        ),
    );
    // 未定の辺が n 本なら、角でのつながりが n-1 か所あればひと続き。
    if (
      linkedCorners.length >= undecidedSides.length - 1 &&
      !isOnlyLoopAroundCell(board, marks, edges)
    ) {
      crosses.push(...undecidedSides.map((side) => edges[side]!));
    }
  }
  return crosses;
}

function isOnlyLoopAroundCell(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  edges: readonly number[],
): boolean {
  if (countAllMarks(marks, LINE) !== countMarks(marks, edges, LINE)) {
    return false;
  }
  const closed = marks.slice();
  for (const edge of edges) {
    closed[edge] = LINE;
  }
  return areLoopPuzzleReadingCluesMatched(board, closed);
}

/** 線の端になっている点か。 */
export function isLoopPuzzleLineEnd(
  { grid }: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  dot: number,
): boolean {
  return countMarks(marks, grid.edgesByDot[dot]!, LINE) === 1;
}
