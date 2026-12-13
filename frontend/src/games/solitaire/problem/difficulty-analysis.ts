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
  /** 素朴な手すべての網の局面の数。 */
  graphNodeCount: number;
};

export type SolitaireTrapAnalysis = Omit<NaturalTraps, "labels">;

/**
 * 1問の難易度の分析。
 * - `invalid`: 解き筋が見つからない。
 * - `analyzed`: `traps` は、罠を調べたとき（`needsSolitaireTrapAnalysis`）だけある。段 T だけで分類が決まる配り方は、
 *   解法器も読むモデルも流さない（段が1の配り方は、素朴な解き方の勝ち筋がそのまま解き筋なので成立とする）。
 * 網が大きすぎて段が決まらないことは `natural.tiers` の `null` で表し、分類が評価不能にする。
 */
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

/**
 * 段 T だけでは分類が決まらず、罠を調べる要る配り方か。4つの変種のどれかで網が大きすぎるか、段1・段3 が変種で変わる配り方は、
 * 罠を調べなくても評価不能か提供範囲外に決まる。
 */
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

/**
 * 1問の難易度の特徴（段 T と、罠の後の進み G）を最初から求める。定義は導入調査の難易度の資料
 * （`docs/パズル/導入調査/ソリティア/ソリティア難易度.md` の版7）で、値は調査コードの期待値と一致させてある。
 */
export function analyzeSolitaireDifficulty(
  problem: SolitaireProblem,
): SolitaireDifficultyAnalysis {
  const play = analyzeNaturalPlay(problem);
  const natural = summarizeSolitaireNaturalPlay(play);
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
