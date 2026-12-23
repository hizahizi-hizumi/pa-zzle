import {
  applyLoopPuzzleBasicReading,
  CROSS,
  decideEdges,
  inspectClosedLoops,
  LINE,
  type LoopPuzzleReadingFindings,
  type LoopPuzzleReadingMarks,
  UNDECIDED,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import { readLoopPuzzleCorners } from "@/games/loop-puzzle/problem/generation/corner-reading";
import type { LoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";

/**
 * 辺を仮に決めた後の読み。
 * - `basic`: 数字と点だけ。
 * - `corner`: 角の定石も使う。
 */
export type LoopPuzzleLookaheadReading = "basic" | "corner";

/**
 * 仮に決めて行き詰まった記録。
 * - `depth`: 行き詰まりが見えるまでに、盤面全体へ読みを当てた回数。仮に決めた線だけで輪が閉じるときも 1。
 * - `decidedCount`: その間に頭の中で決まった辺の数（仮に決めた辺は数えない）。
 */
type Refutation = { depth: number; decidedCount: number };

function refuteWithCorners(
  board: LoopPuzzleReadingBoard,
  assumed: LoopPuzzleReadingMarks,
  maximumDepth: number,
): Refutation | null {
  let marks = assumed;
  let decidedCount = 0;
  for (let depth = 1; depth <= maximumDepth; depth += 1) {
    const next = marks.slice();
    const basic = applyLoopPuzzleBasicReading(board, next, undefined, 1);
    if (basic.status === "solved") {
      return null;
    }
    const corners = readLoopPuzzleCorners(board, marks, "neighbor");
    if (basic.status === "contradiction" || corners === null) {
      return { depth, decidedCount };
    }
    const decidedByCorners = decideEdges(next, corners);
    if (decidedByCorners === null) {
      return { depth, decidedCount };
    }
    const newlyDecidedCount = basic.newlyDecidedCount + decidedByCorners.length;
    if (newlyDecidedCount === 0) {
      return null;
    }
    decidedCount += newlyDecidedCount;
    const loops = inspectClosedLoops(
      board,
      next,
      decidedByCorners.filter((edge) => next[edge] === LINE),
    );
    if (loops !== "open") {
      return loops === "solved" ? null : { depth, decidedCount };
    }
    marks = next;
  }
  return null;
}

function refute(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  edge: number,
  assumedMark: typeof LINE | typeof CROSS,
  maximumDepth: number,
  reading: LoopPuzzleLookaheadReading,
): Refutation | null {
  const assumed = marks.slice();
  assumed[edge] = assumedMark;
  if (assumedMark === LINE) {
    const loops = inspectClosedLoops(board, assumed, [edge]);
    if (loops !== "open") {
      return loops === "solved" ? null : { depth: 1, decidedCount: 0 };
    }
  }
  if (reading === "corner") {
    return refuteWithCorners(board, assumed, maximumDepth);
  }
  const result = applyLoopPuzzleBasicReading(
    board,
    assumed,
    board.grid.unitsByEdge[edge]!,
    maximumDepth,
  );
  return result.status === "contradiction"
    ? { depth: result.rounds, decidedCount: result.newlyDecidedCount }
    : null;
}

export type LoopPuzzleLookaheadResult = LoopPuzzleReadingFindings & {
  /** 効いた仮置きのうち、最も深いものの深さ。 */
  depth: number;
  /** 効いた仮置きのうち、頭の中で決まる辺がいちばん少ないものの、その数。 */
  fewestDecidedCount: number;
  /** 効いた仮置きの数。 */
  refutationCount: number;
};

/**
 * 行き詰まる仮置きを、`maximumDepth` の深さまで全部探す。`shallowest` では、そのうち最も浅い深さのものだけにする。無ければ `null`。
 */
export function readLoopPuzzleLookaheads(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  maximumDepth: number,
  reading: LoopPuzzleLookaheadReading,
  depths: "shallowest" | "all" = "shallowest",
): LoopPuzzleLookaheadResult | null {
  let refutations: (Refutation & { edge: number; assumedMark: number })[] = [];
  let searchedDepth = maximumDepth;
  for (let edge = 0; edge < marks.length; edge += 1) {
    if (marks[edge] !== UNDECIDED) {
      continue;
    }
    for (const assumedMark of [LINE, CROSS] as const) {
      const refutation = refute(
        board,
        marks,
        edge,
        assumedMark,
        searchedDepth,
        reading,
      );
      if (refutation) {
        if (depths === "shallowest") {
          searchedDepth = refutation.depth;
        }
        refutations.push({ ...refutation, edge, assumedMark });
      }
    }
  }
  refutations = refutations.filter(({ depth }) => depth <= searchedDepth);
  if (refutations.length === 0) {
    return null;
  }
  return {
    depth: Math.max(...refutations.map(({ depth }) => depth)),
    fewestDecidedCount: Math.min(
      ...refutations.map(({ decidedCount }) => decidedCount),
    ),
    refutationCount: refutations.length,
    lines: refutations.flatMap(({ edge, assumedMark }) =>
      assumedMark === CROSS ? [edge] : [],
    ),
    crosses: refutations.flatMap(({ edge, assumedMark }) =>
      assumedMark === LINE ? [edge] : [],
    ),
  };
}

/** 行き詰まる仮置きを1つだけ探す。深さが要らないときに使う。 */
export function findLoopPuzzleLookahead(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  maximumDepth: number,
  reading: LoopPuzzleLookaheadReading,
): LoopPuzzleReadingFindings | null {
  for (let edge = 0; edge < marks.length; edge += 1) {
    if (marks[edge] !== UNDECIDED) {
      continue;
    }
    if (refute(board, marks, edge, LINE, maximumDepth, reading)) {
      return { lines: [], crosses: [edge] };
    }
    if (refute(board, marks, edge, CROSS, maximumDepth, reading)) {
      return { lines: [edge], crosses: [] };
    }
  }
  return null;
}
