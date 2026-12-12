import {
  type NurikabeReadingFeatures,
  solveNurikabeLikeHuman,
} from "@/games/nurikabe/problem/generation/human-solver";
import { countNurikabeSolutions } from "@/games/nurikabe/problem/generation/solver";
import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";

export type NurikabeScaleMetrics = {
  width: number;
  height: number;
  clueCount: number;
  maximumClue: number;
};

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
      // 読むモデルの結論は決まりから確かに言えることだけなので、解き切れた問題の答えは1つになる。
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
