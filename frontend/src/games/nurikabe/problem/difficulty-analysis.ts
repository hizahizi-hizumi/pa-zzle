import {
  type NurikabeReadingFeatures,
  solveNurikabeLikeHuman,
} from "@/games/nurikabe/problem/generation/human-solver";
import { countNurikabeSolutions } from "@/games/nurikabe/problem/generation/solver";
import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";

/** 難易度特徴と比べるための問題の規模。挑戦ではなく、生成条件と作業量の側の値。 */
export type NurikabeScaleMetrics = {
  width: number;
  height: number;
  clueCount: number;
  /** 最大の数字（最大の島の広さ）。 */
  maximumClue: number;
};

/**
 * - `analyzed`: 読むモデル（段1〜6）で解き切れた。読むモデルの結論は決まりから確かに言えることだけなので、答えは1つ。
 * - `unsupported`: 答えは1つだが段1〜6では解き切れないか、答えの数を数え切れなかった。
 * - `invalid`: 答えが無いか、2つ以上ある。
 */
export type NurikabeDifficultyAnalysis =
  | {
      status: "analyzed";
      scale: NurikabeScaleMetrics;
      features: NurikabeReadingFeatures;
    }
  | { status: "unsupported"; scale: NurikabeScaleMetrics }
  | {
      status: "invalid";
      reason: "no-solution" | "multiple-solutions";
      scale: NurikabeScaleMetrics;
    };

export function measureNurikabeScale(
  problem: NurikabeProblem,
): NurikabeScaleMetrics {
  const clues = problem.clues.filter((clue) => clue !== null);
  return {
    width: problem.width,
    height: problem.height,
    clueCount: clues.length,
    maximumClue: Math.max(0, ...clues),
  };
}

export function analyzeNurikabeDifficulty(
  problem: NurikabeProblem,
): NurikabeDifficultyAnalysis {
  const scale = measureNurikabeScale(problem);
  const solve = solveNurikabeLikeHuman(problem);
  switch (solve.status) {
    case "solved":
      return { status: "analyzed", scale, features: solve.features };
    case "contradiction":
      return { status: "invalid", reason: "no-solution", scale };
    case "stuck": {
      const solutionCount = countNurikabeSolutions(problem);
      if (solutionCount === 0) {
        return { status: "invalid", reason: "no-solution", scale };
      }
      if (solutionCount !== null && solutionCount >= 2) {
        return { status: "invalid", reason: "multiple-solutions", scale };
      }
      return { status: "unsupported", scale };
    }
  }
}
