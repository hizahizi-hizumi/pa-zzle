import { checkLineConnectSolution } from "@/games/line-connect/problem/generation/exact-solver";
import {
  LINE_CONNECT_ENDGAME_OPEN_CELL_COUNT,
  type LineConnectStall,
  type LineConnectStallKind,
  traceLineConnectHumanSolve,
} from "@/games/line-connect/problem/generation/human-solver";
import { getLineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import type {
  LineConnectProblem,
  LineConnectSolveWorkload,
} from "@/games/line-connect/problem/problem";
import {
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";

/**
 * 難易度の分類と記録に使う特徴。手詰まり（基本の読みだけでは何も決まらない所）は、残りを見渡せる終盤のものを数えない。
 * - `deadEndCount`・`cutOffCount`・`crossingCount`・`bottleneckCount`・`chainCount`: 手詰まりを、抜けるのに要る読みの種類で分けた数。
 *   行き止まり・切り離し・横切り・くびれはすぐ見え、連鎖は線を何マスもたどって見える。
 * - `longChainCount`: 連鎖のうち、線を2回以上延ばした先まで読むものの数。
 * - `readingDepth`: 解き切るのに要る、いちばん深い読み。先を読まずに解けるなら 0、すぐ見えるなら 1、
 *   連鎖なら線を延ばす回数に 1 を足した値。終盤も含む。
 * - `detourLineCount`: 丸から丸へのいちばん短い道より遠回りする線の数。
 * - `uniquenessAwareChainCount`: 「答えは1通り」と知っていて、引き替えられる形を除ける人に残る連鎖の数。連鎖の少ない問題では測らず 0。
 */
export type LineConnectReadingFeatures = {
  stallCount: number;
  deadEndCount: number;
  cutOffCount: number;
  crossingCount: number;
  bottleneckCount: number;
  chainCount: number;
  longChainCount: number;
  readingDepth: number;
  detourLineCount: number;
  uniquenessAwareChainCount: number;
  entryRatio: number;
};

export type LineConnectDifficultyAnalysis =
  | {
      status: "analyzed";
      cellCount: number;
      lineCount: number;
      /** 線ごとの答えのマスの並び。 */
      lines: readonly (readonly number[])[];
      stalls: readonly LineConnectStall[];
      reading: LineConnectReadingFeatures;
    }
  | { status: "unsupported" }
  | {
      status: "invalid";
      reason: "no-solution" | "multiple-solutions" | "search-limit";
    };

const SOLUTION_NODE_LIMIT = 200_000;

const UNIQUENESS_AWARE_MINIMUM_CHAIN_COUNT = 4;

function countStalls(
  stalls: readonly LineConnectStall[],
  kind?: LineConnectStallKind,
): number {
  return stalls.filter(
    (stall) =>
      stall.openCellCount > LINE_CONNECT_ENDGAME_OPEN_CELL_COUNT &&
      (kind === undefined || stall.kind === kind),
  ).length;
}

function isDetour(board: LineConnectBoard, line: readonly number[]): boolean {
  const start = getLineConnectCellPosition(board, line[0]!);
  const end = getLineConnectCellPosition(board, line[line.length - 1]!);
  const shortestStepCount =
    Math.abs(start.row - end.row) + Math.abs(start.column - end.column);
  return line.length - 1 > shortestStepCount;
}

function countUniquenessAwareChains(
  board: LineConnectBoard,
  chainCount: number,
): number {
  if (chainCount < UNIQUENESS_AWARE_MINIMUM_CHAIN_COUNT) {
    return 0;
  }
  const trace = traceLineConnectHumanSolve(
    getLineConnectReadingGrid(board.width, board.height),
    board.pairs,
    { usesUniqueness: true },
  );
  return trace.status === "contradiction"
    ? 0
    : countStalls(trace.stalls, "chain");
}

export function analyzeLineConnectDifficulty({
  board,
}: LineConnectProblem): LineConnectDifficultyAnalysis {
  const grid = getLineConnectReadingGrid(board.width, board.height);
  const trace = traceLineConnectHumanSolve(grid, board.pairs);
  switch (trace.status) {
    case "contradiction":
      return { status: "invalid", reason: "no-solution" };
    case "stuck": {
      const check = checkLineConnectSolution(
        grid,
        board.pairs,
        SOLUTION_NODE_LIMIT,
      );
      return check.status === "unique"
        ? { status: "unsupported" }
        : { status: "invalid", reason: check.status };
    }
    case "solved": {
      const { stalls, lines, entryRatio } = trace;
      const chainCount = countStalls(stalls, "chain");
      return {
        status: "analyzed",
        cellCount: grid.cellCount,
        lineCount: board.pairs.length,
        lines,
        stalls,
        reading: {
          stallCount: countStalls(stalls),
          deadEndCount: countStalls(stalls, "dead-end"),
          cutOffCount: countStalls(stalls, "cut-off"),
          crossingCount: countStalls(stalls, "crossing"),
          bottleneckCount: countStalls(stalls, "bottleneck"),
          chainCount,
          longChainCount: countStalls(
            stalls.filter(({ depth }) => depth >= 2),
            "chain",
          ),
          readingDepth: Math.max(0, ...stalls.map(({ depth }) => depth + 1)),
          detourLineCount: lines.filter((line) => isDetour(board, line)).length,
          uniquenessAwareChainCount: countUniquenessAwareChains(
            board,
            chainCount,
          ),
          entryRatio,
        },
      };
    }
  }
}

export function createLineConnectSolveWorkload({
  cellCount,
  lineCount,
  reading,
}: Extract<
  LineConnectDifficultyAnalysis,
  { status: "analyzed" }
>): LineConnectSolveWorkload {
  return {
    cellCount,
    lineCount,
    readingCount: reading.stallCount,
    lookaheadCount: reading.chainCount,
  };
}
