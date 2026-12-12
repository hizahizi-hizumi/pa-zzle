import {
  type ReadingModelOptions,
  type ReadingMove,
  ReadingSolver,
} from "@/games/solitaire/problem/generation/reading-model";
import type { SolitaireProblem } from "@/games/solitaire/problem/problem";

/**
 * 解けるかを確かめる解法器の手の範囲と上限。調査コードの `survey` と同じく狭い手の範囲から順に解き、
 * どれでも解き筋が見つからなければ、規則の手をすべて使う読むモデル（`resurvey5`）で解き直す。
 */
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

/** 配った盤面の解き筋（読むモデルの手）。どの解法器でも見つからなければ `null`。 */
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
