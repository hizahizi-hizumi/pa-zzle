import { countLightUpSolutions } from "@/games/light-up/problem/generation/exact-solver";
import {
  LIGHT_UP_MAXIMUM_CHAIN_DEPTH,
  type LightUpBasicReadingSummary,
  type LightUpLookaheadSummary,
  summarizeLightUpLookaheads,
  traceLightUpHumanSolve,
} from "@/games/light-up/problem/generation/human-solver";
import { createLightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";
import type {
  LightUpProblem,
  LightUpSolveWorkload,
} from "@/games/light-up/problem/problem";
import { formatLightUpBoard } from "@/games/light-up/puzzle/board";

/**
 * - `size`: 盤面の一辺（調査の長方形の盤面では長い辺）。
 * - `exactNodeCount`: 一意性を確かめた探索の局面の数。
 */
export type LightUpScaleFeatures = {
  size: number;
  whiteCellCount: number;
  blackCount: number;
  clueCount: number;
  unnumberedBlackShare: number;
  bulbCount: number;
  exactNodeCount: number;
};

/** `lightBulbShare` は、解のカメラのうち、基本の読みの視界で決まったものの割合。 */
export type LightUpReadingFeatures = LightUpLookaheadSummary &
  LightUpBasicReadingSummary & {
    lightBulbShare: number;
  };

/**
 * - `invalid`: 解が無い、2つ以上ある、一意性の探索が上限に達した。
 * - `unsupported`: 一意解だが、読むモデルが4手先まで調べても止まる。
 * - `analyzed`: 読むモデルで解けた。`requiresTrial` は、終盤より前に4手先が要ったこと（推理の線の外）。
 */
export type LightUpDifficultyAnalysis =
  | { status: "invalid" }
  | { status: "unsupported" }
  | {
      status: "analyzed";
      requiresTrial: boolean;
      scale: LightUpScaleFeatures;
      reading: LightUpReadingFeatures;
    };

/** 調査の長方形の盤面とも突き合わせるため、`LightUpProblem` ではなく `parseLightUpBoard` の記法の行を受ける。 */
export function analyzeLightUpBoardRows(
  rows: readonly string[],
): LightUpDifficultyAnalysis {
  const board = createLightUpReadingBoard(rows);
  const exact = countLightUpSolutions(board);
  if (exact.solutionCount !== 1 || exact.exceededNodeLimit) {
    return { status: "invalid" };
  }
  const trace = traceLightUpHumanSolve(board, LIGHT_UP_MAXIMUM_CHAIN_DEPTH);
  switch (trace.status) {
    case "contradiction":
      return { status: "invalid" };
    case "needs-trial":
      return { status: "unsupported" };
    case "solved": {
      const lookaheads = summarizeLightUpLookaheads(trace.stalls);
      const bulbCount = trace.solution.reduce((sum, bulb) => sum + bulb, 0);
      const clueCount = board.clues.length;
      return {
        status: "analyzed",
        requiresTrial: lookaheads.trialStallCount > 0,
        scale: {
          size: Math.max(board.height, board.width),
          whiteCellCount: board.cellCount,
          blackCount: board.blackCount,
          clueCount,
          unnumberedBlackShare:
            board.blackCount === 0
              ? 0
              : (board.blackCount - clueCount) / board.blackCount,
          bulbCount,
          exactNodeCount: exact.nodeCount,
        },
        reading: {
          ...lookaheads,
          entryRatio: trace.entryRatio,
          firstStallDecidedRatio: trace.firstStallDecidedRatio,
          basicRoundCount: trace.basicRoundCount,
          clueBulbCount: trace.clueBulbCount,
          lightBulbCount: trace.lightBulbCount,
          lightBulbShare:
            bulbCount === 0 ? 0 : trace.lightBulbCount / bulbCount,
        },
      };
    }
  }
}

export function analyzeLightUpDifficulty(
  problem: LightUpProblem,
): LightUpDifficultyAnalysis {
  return analyzeLightUpBoardRows(formatLightUpBoard(problem.board));
}

export function createLightUpSolveWorkload({
  scale,
  reading,
}: Extract<
  LightUpDifficultyAnalysis,
  { status: "analyzed" }
>): LightUpSolveWorkload {
  return {
    whiteCellCount: scale.whiteCellCount,
    basicRoundCount: reading.basicRoundCount,
    singleLookaheadStallCount:
      reading.lookaheadStallCount - reading.chainStallCount,
    chainStallCount: reading.chainStallCount,
  };
}
