import { measureBlindSolveChance } from "@/games/pipe-puzzle/problem/generation/blind-solve";
import { countPipePuzzleSolutions } from "@/games/pipe-puzzle/problem/generation/exact-solver";
import {
  type PipePuzzleReadingTrace,
  solvePipePuzzleAsHuman,
} from "@/games/pipe-puzzle/problem/generation/human-solver";
import { getPipeTurnOfOpenings } from "@/games/pipe-puzzle/problem/generation/opening-masks";
import type { PipePuzzleSolveWorkload } from "@/games/pipe-puzzle/problem/problem";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import { countPipeTurns } from "@/games/pipe-puzzle/puzzle/pipe";

/**
 * 問題を解く間の読みから取る特徴。割合は、盤のパイプの数に対するもの。
 * - `shapeReadingCount`: 端と隣だけでは進めず、輪か閉じたまとまりになる向きを外した回数。
 * - `shapePipeRatio`: 輪と閉じたまとまりも見て、仮に向けずに決まるパイプの割合。端と隣だけで決まるものは含まない。
 * - `trialCount`: パイプを仮に向けて外した回数。
 * - `deepestTrialStepCount`・`widestTrialPipeCount`: 仮に向けた回ごとの `PipePuzzleTrialConflict` の値の最大。
 * - `deepTrialCount`・`wideTrialCount`: そのうち、`DEEP_TRIAL_STEP_COUNT` 段以上と、`WIDE_TRIAL_PIPE_COUNT` 本以上の回数。
 * - `trialPipeRatio`: 仮に向けないと決まらないパイプの割合。
 * - `straightPipeRatio`: まっすぐのパイプの割合。少ないと、行き止まりと三つまたばかりの似た見た目の盤になる。
 */
export type PipePuzzleReadingFeatures = {
  shapeReadingCount: number;
  shapePipeRatio: number;
  trialCount: number;
  deepestTrialStepCount: number;
  widestTrialPipeCount: number;
  deepTrialCount: number;
  wideTrialCount: number;
  trialPipeRatio: number;
  straightPipeRatio: number;
};

/** `blindSolveChance` は `measureBlindSolveChance` の値。 */
export type PipePuzzleDifficultyFeatures = PipePuzzleReadingFeatures & {
  blindSolveChance: number;
};

export type PipePuzzleDifficultyAnalysis =
  | {
      status: "analyzed";
      features: PipePuzzleDifficultyFeatures;
      trace: PipePuzzleReadingTrace;
    }
  | { status: "unsupported" }
  | { status: "invalid"; reason: "no-solution" | "multiple-solutions" };

const DEEP_TRIAL_STEP_COUNT = 3;
const WIDE_TRIAL_PIPE_COUNT = 4;

export function createPipePuzzleReadingFeatures(
  { pipes }: PipePuzzleBoard,
  trace: PipePuzzleReadingTrace,
): PipePuzzleReadingFeatures {
  const { neighborPipeCount, shapePipeCount, shapeReadingCount, trials } =
    trace;
  const stepCounts = trials.map(({ stepCount }) => stepCount);
  const pipeCounts = trials.map(({ pipeCount }) => pipeCount);
  return {
    shapeReadingCount,
    shapePipeRatio: shapePipeCount / pipes.length,
    trialCount: trials.length,
    deepestTrialStepCount: Math.max(0, ...stepCounts),
    widestTrialPipeCount: Math.max(0, ...pipeCounts),
    deepTrialCount: stepCounts.filter((count) => count >= DEEP_TRIAL_STEP_COUNT)
      .length,
    wideTrialCount: pipeCounts.filter((count) => count >= WIDE_TRIAL_PIPE_COUNT)
      .length,
    trialPipeRatio:
      (pipes.length - neighborPipeCount - shapePipeCount) / pipes.length,
    straightPipeRatio: getPipePuzzleStraightRatio({ pipes }),
  };
}

export function getPipePuzzleStraightRatio({
  pipes,
}: Pick<PipePuzzleBoard, "pipes">): number {
  return pipes.filter((kind) => kind === "straight").length / pipes.length;
}

export function analyzePipePuzzleDifficulty(
  board: PipePuzzleBoard,
): PipePuzzleDifficultyAnalysis {
  const solve = solvePipePuzzleAsHuman(board);
  switch (solve.status) {
    case "contradiction":
      return { status: "invalid", reason: "no-solution" };
    case "stuck": {
      const solutionCount = countPipePuzzleSolutions(board);
      if (solutionCount === 1) {
        return { status: "unsupported" };
      }
      return {
        status: "invalid",
        reason: solutionCount === 0 ? "no-solution" : "multiple-solutions",
      };
    }
    case "solved": {
      const { status: _, ...trace } = solve;
      return {
        status: "analyzed",
        features: {
          ...createPipePuzzleReadingFeatures(board, trace),
          blindSolveChance: measureBlindSolveChance(board, trace.answer),
        },
        trace,
      };
    }
  }
}

/** 答えの向き。数え方は `listPipeOpenings` を参照。 */
export function listPipePuzzleAnswerTurns(
  { pipes }: PipePuzzleBoard,
  { answer }: Pick<PipePuzzleReadingTrace, "answer">,
): readonly number[] {
  return pipes.map((kind, cell) => getPipeTurnOfOpenings(kind, answer[cell]!));
}

export function createPipePuzzleSolveWorkload(
  board: PipePuzzleBoard,
  initialTurns: readonly number[],
  trace: Pick<PipePuzzleReadingTrace, "answer"> & {
    trials: readonly Pick<
      PipePuzzleReadingTrace["trials"][number],
      "pipeCount"
    >[];
  },
): PipePuzzleSolveWorkload {
  const answerTurns = listPipePuzzleAnswerTurns(board, trace);
  return {
    requiredTurnCount: board.pipes.reduce((total, kind, cell) => {
      const turnCount = countPipeTurns(kind);
      const difference = answerTurns[cell]! - initialTurns[cell]!;
      return total + ((difference + turnCount) % turnCount);
    }, 0),
    trialPipeCount: trace.trials.reduce(
      (total, { pipeCount }) => total + pipeCount,
      0,
    ),
  };
}
