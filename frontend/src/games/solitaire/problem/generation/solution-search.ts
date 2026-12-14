import {
  type ReadingModelOptions,
  type ReadingMove,
  ReadingSolver,
} from "@/games/solitaire/problem/generation/reading-model";
import type { SolitaireProblem } from "@/games/solitaire/problem/problem";

// 調査のsurvey・resurvey5と同じ順で探索し、狭い手の範囲で見つからない解き筋も探す。
const solutionSearches: readonly {
  options: ReadingModelOptions;
  limit: number;
}[] = [
  {
    options: {
      partial: false,
      back: false,
      eager: true,
      partialFilter: "v1",
      backChain: false,
    },
    limit: 60_000,
  },
  {
    options: {
      partial: false,
      back: false,
      eager: false,
      partialFilter: "v1",
      backChain: false,
    },
    limit: 60_000,
  },
  {
    options: {
      partial: false,
      back: true,
      eager: false,
      partialFilter: "v1",
      backChain: false,
    },
    limit: 60_000,
  },
  {
    options: {
      partial: true,
      back: false,
      eager: false,
      partialFilter: "v1",
      backChain: false,
    },
    limit: 60_000,
  },
  {
    options: {
      partial: true,
      back: true,
      eager: false,
      partialFilter: "v1",
      backChain: false,
    },
    limit: 100_000,
  },
  {
    options: {
      partial: true,
      back: true,
      eager: false,
      partialFilter: "v2",
      backChain: true,
    },
    limit: 200_000,
  },
];

export function findSolitaireSolution(
  problem: SolitaireProblem,
): readonly ReadingMove[] | null {
  for (const { options, limit } of solutionSearches) {
    const result = new ReadingSolver(options).solve(problem.columns, limit);
    if (result.status === "win") {
      return result.path;
    }
  }
  return null;
}
