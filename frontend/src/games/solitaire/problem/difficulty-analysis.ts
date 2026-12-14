import {
  analyzeNaturalPlay,
  type NaturalPlay,
  type NaturalTier,
} from "@/games/solitaire/problem/generation/natural-graph";
import { findSolitaireSolution } from "@/games/solitaire/problem/generation/solution-search";
import {
  analyzeNaturalTraps,
  type NaturalTraps,
} from "@/games/solitaire/problem/generation/trap-analysis";
import type { SolitaireProblem } from "@/games/solitaire/problem/problem";

export type { SolitaireTrapDepths } from "@/games/solitaire/problem/generation/trap-analysis";

export type SolitaireNaturalTier = NaturalTier;

export type SolitaireNaturalAnalysis = Omit<NaturalPlay, "graph"> & {
  graphNodeCount: number;
};

export type SolitaireTrapAnalysis = Omit<NaturalTraps, "labels">;

export type SolitaireDifficultyAnalysis =
  | { status: "invalid"; natural: SolitaireNaturalAnalysis }
  | {
      status: "analyzed";
      natural: SolitaireNaturalAnalysis;
      traps: SolitaireTrapAnalysis | null;
    };

export function summarizeSolitaireNaturalPlay({
  tiers,
  safeTier,
  graph,
}: NaturalPlay): SolitaireNaturalAnalysis {
  return { tiers, safeTier, graphNodeCount: graph.nodes.size };
}

export function summarizeSolitaireTraps({
  all,
  safe,
  oracle,
}: NaturalTraps): SolitaireTrapAnalysis {
  return { all, safe, oracle };
}

export function needsSolitaireTrapAnalysis(
  natural: SolitaireNaturalAnalysis,
): boolean {
  const tiers = Object.values(natural.tiers);
  if (tiers.some((tier) => tier === null)) {
    return false;
  }
  return (
    natural.tiers.full === 2 ||
    (natural.tiers.full === 3 && tiers.every((tier) => tier === 3))
  );
}

export function analyzeSolitaireDifficulty(
  problem: SolitaireProblem,
): SolitaireDifficultyAnalysis {
  const play = analyzeNaturalPlay(problem);
  const natural = summarizeSolitaireNaturalPlay(play);
  // 段1の素朴な勝ち筋はそのまま解き筋になるため、段だけで分類できるときは解法探索を省ける。
  if (!needsSolitaireTrapAnalysis(natural)) {
    return { status: "analyzed", natural, traps: null };
  }
  if (findSolitaireSolution(problem) === null) {
    return { status: "invalid", natural };
  }
  return {
    status: "analyzed",
    natural,
    traps: summarizeSolitaireTraps(analyzeNaturalTraps(play)),
  };
}
