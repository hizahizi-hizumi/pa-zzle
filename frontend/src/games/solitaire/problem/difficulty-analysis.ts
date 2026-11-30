import {
  buildNaturalGraph,
  classifyNaturalGraph,
  type NaturalGraph,
  type NaturalMoveVariant,
  orderNaturalGraph,
  restrictNaturalGraphToSafeFoundations,
} from "@/games/solitaire/problem/generation/natural-graph";
import {
  type ReadingModelOptions,
  type ReadingMove,
  ReadingOracle,
  ReadingSolver,
} from "@/games/solitaire/problem/generation/reading-model";
import {
  labelNaturalGraph,
  measureTrapDepths,
  type NaturalLabels,
  type SolitaireTrapDepths,
} from "@/games/solitaire/problem/generation/trap-analysis";
import type { SolitaireProblem } from "@/games/solitaire/problem/problem";

/**
 * ソリティアの難易度の特徴（段 T と、罠の後の進み G）を求める。定義は導入調査の難易度の資料
 * （`docs/パズル/導入調査/ソリティア/ソリティア難易度.md` の版7）で、値は調査コードの期待値と一致させてある。
 * 分類（レベルへの当てはめ）は `difficulty.ts` が持つ。
 */

/** 素朴な手の4つの変種。段1・段3 は「すべての道筋」についての約束なので、4つのどれでも同じ段のときだけ使う。 */
export const solitaireNaturalVariants = {
  full: { empty: true, partialToFoundation: true },
  noEmpty: { empty: false, partialToFoundation: true },
  noPartial: { empty: true, partialToFoundation: false },
  basic: { empty: false, partialToFoundation: false },
} as const satisfies Record<string, NaturalMoveVariant>;

export type SolitaireNaturalVariant = keyof typeof solitaireNaturalVariants;

/** 段 T。1 = どの道筋も勝ち、2 = 勝ちと詰みの両方、3 = どの道筋も詰み。網が大きすぎてたどり切れなければ `null`。 */
export type SolitaireNaturalTier = 1 | 2 | 3;

/**
 * 素朴な解き方の分析。
 * - `tiers`: 変種ごとの段 T。
 * - `safeTier`: 安全な組札送りがある局面ではそれだけを打つ網での段（素朴な手すべてで）。
 */
export type SolitaireNaturalAnalysis = {
  tiers: Record<SolitaireNaturalVariant, SolitaireNaturalTier | null>;
  safeTier: SolitaireNaturalTier | null;
  graph: NaturalGraph;
};

/** 読むモデルの1回の問い合わせと、1問の合計の局面数の上限（調査で決めた値。打ち切りは1回だけ流す）。 */
export const SOLITAIRE_ORACLE_QUERY_LIMIT = 40_000;
export const SOLITAIRE_ORACLE_BUDGET = 2_000_000;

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

/** 素朴な解き方の網を4つの変種で作り、段 T を求める。読むモデルは使わない。罠の分析に使う網（素朴な手すべて）だけを残す。 */
export function analyzeSolitaireNaturalPlay(
  problem: SolitaireProblem,
): SolitaireNaturalAnalysis {
  const build = (variant: NaturalMoveVariant) =>
    buildNaturalGraph(problem.columns, problem.stock, variant);
  const graph = build(solitaireNaturalVariants.full);
  return {
    tiers: {
      full: classifyNaturalGraph(graph),
      noEmpty: classifyNaturalGraph(build(solitaireNaturalVariants.noEmpty)),
      noPartial: classifyNaturalGraph(
        build(solitaireNaturalVariants.noPartial),
      ),
      basic: classifyNaturalGraph(build(solitaireNaturalVariants.basic)),
    },
    safeTier: classifyNaturalGraph(
      restrictNaturalGraphToSafeFoundations(graph),
    ),
    graph,
  };
}

/**
 * 罠の分析。網の節点に読むモデルで解けるかの札を付け、素朴な手すべての網（`all`）と、安全な組札送りだけを先に打つ網（`safe`）で、
 * 罠の後の進み G を区切り方の両端で求める。`safe` は、その網の段が2か3のときだけ求める。
 * `labels` は付けた札。`oracle` は読むモデルに問い合わせた回数と調べた局面数と、打ち切った回数。
 */
export type SolitaireTrapAnalysis = {
  all: SolitaireTrapDepths;
  safe: SolitaireTrapDepths | null;
  labels: NaturalLabels;
  oracle: { queries: number; nodes: number; unknown: number };
};

/** 解けると確かめた配り方の、段2・段3 の網に札を付け、罠の後の進みを求める。 */
export function analyzeSolitaireTraps(
  natural: SolitaireNaturalAnalysis,
  limits: { queryLimit: number; budget: number } = {
    queryLimit: SOLITAIRE_ORACLE_QUERY_LIMIT,
    budget: SOLITAIRE_ORACLE_BUDGET,
  },
): SolitaireTrapAnalysis {
  const { graph } = natural;
  const oracle = new ReadingOracle(limits.queryLimit, limits.budget);
  const labels = labelNaturalGraph(graph, orderNaturalGraph(graph), oracle);
  const all = measureTrapDepths(graph, labels);
  const safe =
    natural.safeTier === 2 || natural.safeTier === 3
      ? measureTrapDepths(restrictNaturalGraphToSafeFoundations(graph), labels)
      : null;
  return {
    all,
    safe,
    labels,
    oracle: {
      queries: oracle.queries,
      nodes: oracle.used,
      unknown: oracle.unknown,
    },
  };
}

/**
 * 1問の難易度の分析。
 * - `invalid`: 解き筋が見つからない。
 * - `analyzed`: `traps` は、罠を調べたとき（`needsSolitaireTrapAnalysis`）だけある。段 T だけで分類が決まる配り方は、
 *   解法器も読むモデルも流さない（段が1の配り方は、素朴な解き方の勝ち筋がそのまま解き筋なので成立とする）。
 * 網が大きすぎて段が決まらないことは `natural.tiers` の `null` で表し、分類が評価不能にする。
 */
export type SolitaireDifficultyAnalysis =
  | { state: "invalid"; natural: SolitaireNaturalAnalysis }
  | {
      state: "analyzed";
      natural: SolitaireNaturalAnalysis;
      traps: SolitaireTrapAnalysis | null;
    };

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

/** 1問を最初から分析する。 */
export function analyzeSolitaireDifficulty(
  problem: SolitaireProblem,
): SolitaireDifficultyAnalysis {
  const natural = analyzeSolitaireNaturalPlay(problem);
  if (!needsSolitaireTrapAnalysis(natural)) {
    return { state: "analyzed", natural, traps: null };
  }
  if (findSolitaireSolution(problem) === null) {
    return { state: "invalid", natural };
  }
  return { state: "analyzed", natural, traps: analyzeSolitaireTraps(natural) };
}
