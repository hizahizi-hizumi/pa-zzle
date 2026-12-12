import {
  type CardSet,
  canStack,
  cardSetOf,
  encodeCards,
  isSafeToFoundation,
  KING_RANK,
  RANK,
  RANKS_PER_SUIT,
  runStart,
  SUIT,
} from "@/games/solitaire/problem/generation/card-tables";
import type { SolitaireProblem } from "@/games/solitaire/problem/problem";

/**
 * 試すモデル（素朴な解き方）の網。素朴な解き方は、置ける手だけを打ち、置ける手が無いときだけ実際の山札の順で1枚めくる。
 * 導入調査の調査コード `solitaire_difficulty.py` の `nat_candidates`・`natural_graph` ほかを、手の並びと網の作り方まで同じに移したもの。
 * 網の節点の順は、読むモデルへ問い合わせる順を決め、打ち切りに効くので、変えると分類が変わる。
 */

/**
 * 素朴な局面。列は並べ替えて同じになる局面を同じとみなすので、網の節点では列を並べ替えた形（`createNaturalState`）で持つ。
 * `stockReversed` は山札を逆順に並べたもので、末尾が次にめくる札。`waste` は捨て札で、末尾が一番上。
 */
export type NaturalState = {
  key: string;
  tab: readonly (readonly number[])[];
  foundations: readonly number[];
  stockReversed: readonly number[];
  waste: readonly number[];
};

/**
 * 素朴な解き方の置ける手。
 * - `TF`: 列 `from` の一番上を組札へ。`WF`: 捨て札の一番上を組札へ。
 * - `TT`: 列 `from` の並びの始まり `at` から上を列 `to` へ（列の一番奥から始まる K 以外の並びは、列を空ける手）。
 * - `WT`: 捨て札の一番上を列 `to` へ。
 * - `PF`: 列 `from` の並びの途中 `at` から上を列 `to` へ動かし、その下に出た札を組札へ送る。
 */
export type NaturalMove =
  | { type: "TF"; from: number }
  | { type: "WF" }
  | { type: "TT"; from: number; at: number; to: number }
  | { type: "WT"; to: number }
  | { type: "PF"; from: number; at: number; to: number };

/** 素朴な手の範囲。`empty` は列を空ける手、`partialToFoundation` は PF を打つか。 */
type NaturalMoveVariant = {
  empty: boolean;
  partialToFoundation: boolean;
};

/** 網の子。勝ち・詰み（`state` は詰んだ局面）・次の節点。 */
export type NaturalChild =
  | { kind: "win"; key: "win" }
  | { kind: "stuck"; key: string; state: NaturalState }
  | { kind: "node"; key: string };

export type NaturalEdge = { move: NaturalMove; child: NaturalChild };

export type NaturalNode = {
  state: NaturalState;
  edges: readonly NaturalEdge[];
};

/**
 * 素朴な解き方で行ける局面の網。節点は、置ける手が1つ以上ある局面（めくりを済ませた後）。`nodes` の順は網を作った順。
 * `root` が勝ち・詰みのこともある。節点が上限を超えたら、作るのをやめて `complete` を偽にする。
 */
export type NaturalGraph = {
  root: NaturalChild;
  nodes: ReadonlyMap<string, NaturalNode>;
  complete: boolean;
};

function createNaturalState(
  tab: readonly (readonly number[])[],
  foundations: readonly number[],
  stockReversed: readonly number[],
  waste: readonly number[],
): NaturalState {
  const encoded = tab.map((column) => ({
    column,
    code: encodeCards(column),
  }));
  encoded.sort((left, right) =>
    left.code < right.code ? -1 : left.code > right.code ? 1 : 0,
  );
  return {
    key: `${encoded.map(({ code }) => code).join("|")}/${foundations.join(",")}/${encodeCards(stockReversed)}/${encodeCards(waste)}`,
    tab: encoded.map(({ column }) => column),
    foundations,
    stockReversed,
    waste,
  };
}

function isCompleteFoundations(foundations: readonly number[]): boolean {
  return foundations.every((count) => count === RANKS_PER_SUIT);
}

/** 素朴な解き方の置ける手。並びは組札へ・並びを動かす・捨て札を列へ、の順で、末尾に PF を足す。 */
export function listNaturalMoves(
  tab: readonly (readonly number[])[],
  foundations: readonly number[],
  waste: readonly number[],
  variant: NaturalMoveVariant,
): NaturalMove[] {
  const out: NaturalMove[] = [];
  tab.forEach((column, index) => {
    if (column.length > 0) {
      const card = column[column.length - 1]!;
      if (foundations[SUIT[card]!] === RANK[card]! - 1) {
        out.push({ type: "TF", from: index });
      }
    }
  });
  const wasteTop = waste[waste.length - 1];
  if (
    wasteTop !== undefined &&
    foundations[SUIT[wasteTop]!] === RANK[wasteTop]! - 1
  ) {
    out.push({ type: "WF" });
  }
  let firstEmpty = -1;
  for (let column = 0; column < 7; column += 1) {
    if (tab[column]!.length === 0) {
      firstEmpty = column;
      break;
    }
  }
  tab.forEach((column, index) => {
    if (column.length === 0) {
      return;
    }
    const start = runStart(column);
    const card = column[start]!;
    if (start === 0 && (RANK[card] === KING_RANK || !variant.empty)) {
      return;
    }
    for (let to = 0; to < 7; to += 1) {
      if (to === index) {
        continue;
      }
      const target = tab[to]!;
      if (target.length > 0) {
        if (canStack(card, target[target.length - 1]!)) {
          out.push({ type: "TT", from: index, at: start, to });
        }
      } else if (RANK[card] === KING_RANK && to === firstEmpty) {
        out.push({ type: "TT", from: index, at: start, to });
      }
    }
  });
  if (wasteTop !== undefined) {
    for (let to = 0; to < 7; to += 1) {
      const target = tab[to]!;
      if (target.length > 0) {
        if (canStack(wasteTop, target[target.length - 1]!)) {
          out.push({ type: "WT", to });
        }
      } else if (RANK[wasteTop] === KING_RANK && to === firstEmpty) {
        out.push({ type: "WT", to });
      }
    }
  }
  if (variant.partialToFoundation) {
    tab.forEach((column, index) => {
      if (column.length === 0) {
        return;
      }
      const start = runStart(column);
      for (let at = start + 1; at < column.length; at += 1) {
        const below = column[at - 1]!;
        if (foundations[SUIT[below]!] !== RANK[below]! - 1) {
          continue;
        }
        const card = column[at]!;
        for (let to = 0; to < 7; to += 1) {
          const target = tab[to]!;
          if (
            to !== index &&
            target.length > 0 &&
            canStack(card, target[target.length - 1]!)
          ) {
            out.push({ type: "PF", from: index, at, to });
          }
        }
      }
    });
  }
  return out;
}

type RawNaturalState = {
  tab: readonly (readonly number[])[];
  foundations: readonly number[];
  stockReversed: readonly number[];
  waste: readonly number[];
};

function applyNaturalMove(
  move: NaturalMove,
  state: RawNaturalState,
): RawNaturalState {
  const tab = [...state.tab];
  const foundations = [...state.foundations];
  let waste = state.waste;
  switch (move.type) {
    case "TF": {
      const column = tab[move.from]!;
      const card = column[column.length - 1]!;
      tab[move.from] = column.slice(0, -1);
      foundations[SUIT[card]!]! += 1;
      break;
    }
    case "WF": {
      const card = waste[waste.length - 1]!;
      waste = waste.slice(0, -1);
      foundations[SUIT[card]!]! += 1;
      break;
    }
    case "TT": {
      tab[move.to] = [...tab[move.to]!, ...tab[move.from]!.slice(move.at)];
      tab[move.from] = tab[move.from]!.slice(0, move.at);
      break;
    }
    case "WT": {
      tab[move.to] = [...tab[move.to]!, waste[waste.length - 1]!];
      waste = waste.slice(0, -1);
      break;
    }
    case "PF": {
      const column = tab[move.from]!;
      tab[move.to] = [...tab[move.to]!, ...column.slice(move.at)];
      const below = column[move.at - 1]!;
      tab[move.from] = column.slice(0, move.at - 1);
      foundations[SUIT[below]!]! += 1;
      break;
    }
  }
  return { tab, foundations, stockReversed: state.stockReversed, waste };
}

/**
 * 置ける手が出るまでめくる。置ける手が無いまま1周したら詰み。
 * 1周の後さらに1回めくってから詰みとする（調査コードの `_nat_advance` と同じ。増えた局面は1周の中で調べた局面と同じなので、
 * 詰みかどうかは変わらない）。
 */
function advanceNaturalState(
  state: RawNaturalState,
  variant: NaturalMoveVariant,
): { state: RawNaturalState; outcome: "win" | "stuck" | "moves" } {
  const { tab, foundations } = state;
  let { stockReversed, waste } = state;
  let flips = 0;
  while (true) {
    if (isCompleteFoundations(foundations)) {
      return {
        state: { tab, foundations, stockReversed, waste },
        outcome: "win",
      };
    }
    if (listNaturalMoves(tab, foundations, waste, variant).length > 0) {
      return {
        state: { tab, foundations, stockReversed, waste },
        outcome: "moves",
      };
    }
    const total = stockReversed.length + waste.length;
    if (total === 0 || flips > total + 1) {
      return {
        state: { tab, foundations, stockReversed, waste },
        outcome: "stuck",
      };
    }
    if (stockReversed.length > 0) {
      waste = [...waste, stockReversed[stockReversed.length - 1]!];
      stockReversed = stockReversed.slice(0, -1);
    } else {
      stockReversed = [...waste].reverse();
      waste = [];
    }
    flips += 1;
  }
}

/** めくりを済ませ、列を並べ替えた形にした局面と、その局面での置ける手（勝ち・詰みならその印）。 */
function advanceToCanonical(
  state: RawNaturalState,
  variant: NaturalMoveVariant,
): {
  state: NaturalState;
  outcome: "win" | "stuck" | NaturalMove[];
} {
  const advanced = advanceNaturalState(state, variant);
  const { tab, foundations, stockReversed, waste } = advanced.state;
  const canonical = createNaturalState(tab, foundations, stockReversed, waste);
  if (advanced.outcome !== "moves") {
    return { state: canonical, outcome: advanced.outcome };
  }
  return {
    state: canonical,
    outcome: listNaturalMoves(canonical.tab, foundations, waste, variant),
  };
}

/** 網の節点の上限。超えたら網をたどり切れないとして、評価不能にする。 */
export const NATURAL_GRAPH_NODE_LIMIT = 400_000;

/**
 * 素朴な解き方で行ける局面の網を作る。同じ局面（列の並び替えで同じものを含む）へ進む手は1つの手として数える。
 * 素朴な手は打つたびに「組札の枚数×3 + 正しく重なった組 − 正しくない組 + 列の札の数」が増えるので、網は輪を持たない。
 */
function buildNaturalGraph(
  columns: readonly (readonly number[])[],
  stock: readonly number[],
  variant: NaturalMoveVariant,
  limit = NATURAL_GRAPH_NODE_LIMIT,
): NaturalGraph {
  const start = advanceToCanonical(
    {
      tab: columns,
      foundations: [0, 0, 0, 0],
      stockReversed: [...stock].reverse(),
      waste: [],
    },
    variant,
  );
  if (start.outcome === "win") {
    return {
      root: { kind: "win", key: "win" },
      nodes: new Map(),
      complete: true,
    };
  }
  if (start.outcome === "stuck") {
    return {
      root: { kind: "stuck", key: start.state.key, state: start.state },
      nodes: new Map(),
      complete: true,
    };
  }
  const nodes = new Map<string, NaturalNode>();
  const stack: { state: NaturalState; moves: NaturalMove[] }[] = [
    { state: start.state, moves: start.outcome },
  ];
  const pending = new Set<string>([start.state.key]);
  let complete = true;
  while (stack.length > 0) {
    const { state, moves } = stack.pop()!;
    if (nodes.has(state.key)) {
      continue;
    }
    const edges: NaturalEdge[] = [];
    const reached = new Set<string>();
    for (const move of moves) {
      const next = advanceToCanonical(applyNaturalMove(move, state), variant);
      let child: NaturalChild;
      if (next.outcome === "win") {
        child = { kind: "win", key: "win" };
      } else if (next.outcome === "stuck") {
        child = {
          kind: "stuck",
          key: `stuck:${next.state.key}`,
          state: next.state,
        };
      } else {
        child = { kind: "node", key: next.state.key };
        if (!nodes.has(next.state.key) && !pending.has(next.state.key)) {
          pending.add(next.state.key);
          stack.push({ state: next.state, moves: next.outcome });
        }
      }
      if (reached.has(child.key)) {
        continue;
      }
      reached.add(child.key);
      edges.push({ move, child });
    }
    nodes.set(state.key, { state, edges });
    if (nodes.size > limit) {
      complete = false;
      break;
    }
  }
  return {
    root: { kind: "node", key: start.state.key },
    nodes,
    complete,
  };
}

/** 根から行ける節点を、子が親より後に来る順で返す。 */
export function orderNaturalGraph(graph: NaturalGraph): string[] {
  const { nodes, root } = graph;
  const order: string[] = [];
  if (root.kind !== "node" || !nodes.has(root.key)) {
    return order;
  }
  const state = new Map<string, 1 | 2>();
  const stack: [string, number][] = [[root.key, 0]];
  while (stack.length > 0) {
    const [key, index] = stack.pop()!;
    if (index === 0) {
      if (state.get(key) === 2) {
        continue;
      }
      state.set(key, 1);
    }
    const edges = nodes.get(key)!.edges;
    if (index < edges.length) {
      stack.push([key, index + 1]);
      const child = edges[index]!.child;
      if (
        child.kind === "node" &&
        nodes.has(child.key) &&
        state.get(child.key) === undefined
      ) {
        stack.push([child.key, 0]);
      }
    } else {
      state.set(key, 2);
      order.push(key);
    }
  }
  return order.reverse();
}

/** 素朴な解き方の段 T。1 = どの道筋も勝ちで終わる、2 = 勝ちの道筋と詰みの道筋の両方がある、3 = どの道筋も詰みで終わる。 */
export type NaturalTier = 1 | 2 | 3;

/** 網の段 T。網をたどり切れなければ `null`。 */
function classifyNaturalGraph(graph: NaturalGraph): NaturalTier | null {
  const { nodes, root } = graph;
  if (root.kind === "win") {
    return 1;
  }
  if (root.kind !== "node" || !nodes.has(root.key)) {
    return 3;
  }
  if (!graph.complete) {
    return null;
  }
  const order = orderNaturalGraph(graph);
  const anyWin = new Map<string, boolean>();
  const allWin = new Map<string, boolean>();
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const key = order[index]!;
    let any = false;
    let all = true;
    for (const { child } of nodes.get(key)!.edges) {
      if (child.kind === "win") {
        any = true;
      } else if (child.kind === "node" && nodes.has(child.key)) {
        any = any || anyWin.get(child.key)!;
        all = all && allWin.get(child.key)!;
      } else {
        all = false;
      }
    }
    anyWin.set(key, any);
    allWin.set(key, all);
  }
  if (allWin.get(root.key)) {
    return 1;
  }
  return anyWin.get(root.key) ? 2 : 3;
}

/** 安全な組札送り（読むモデルの安全な組札送りと同じ条件）か。PF は含めない。 */
export function isSafeFoundationMove(
  move: NaturalMove,
  state: NaturalState,
): boolean {
  if (move.type === "TF") {
    const column = state.tab[move.from]!;
    return isSafeToFoundation(column[column.length - 1]!, state.foundations);
  }
  if (move.type === "WF") {
    return isSafeToFoundation(
      state.waste[state.waste.length - 1]!,
      state.foundations,
    );
  }
  return false;
}

/**
 * 安全な組札送りがある節点では、安全な組札送りだけを打つ網（2つ以上あれば、どれを先に打ってもよい）。
 * 安全な札を必ずすぐ組札へ送る人の道筋で、アプリが安全な札を自動で組札へ送るときの網と同じ。
 */
export function restrictNaturalGraphToSafeFoundations(
  graph: NaturalGraph,
): NaturalGraph {
  const nodes = new Map<string, NaturalNode>();
  for (const [key, node] of graph.nodes) {
    const safe = node.edges.filter(({ move }) =>
      isSafeFoundationMove(move, node.state),
    );
    nodes.set(key, safe.length > 0 ? { state: node.state, edges: safe } : node);
  }
  return { root: graph.root, nodes, complete: graph.complete };
}

/** 素朴な手の4つの変種。段1・段3 は「すべての道筋」についての約束なので、4つのどれでも同じ段のときだけ使う。 */
const naturalMoveVariants = {
  full: { empty: true, partialToFoundation: true },
  noEmpty: { empty: false, partialToFoundation: true },
  noPartial: { empty: true, partialToFoundation: false },
  basic: { empty: false, partialToFoundation: false },
} as const satisfies Record<string, NaturalMoveVariant>;

type NaturalMoveVariantName = keyof typeof naturalMoveVariants;

/**
 * 素朴な解き方の分析。網が大きすぎてたどり切れない段は `null`。
 * - `tiers`: 変種ごとの段 T。
 * - `safeTier`: 安全な組札送りがある局面ではそれだけを打つ網での段（素朴な手すべてで）。
 * - `graph`: 罠の分析に使う、素朴な手すべての網。
 */
export type NaturalPlay = {
  tiers: Record<NaturalMoveVariantName, NaturalTier | null>;
  safeTier: NaturalTier | null;
  graph: NaturalGraph;
};

/** 素朴な解き方の網を4つの変種で作り、段 T を求める。読むモデルは使わない。 */
export function analyzeNaturalPlay({
  columns,
  stock,
}: SolitaireProblem): NaturalPlay {
  function build(variant: NaturalMoveVariant): NaturalGraph {
    return buildNaturalGraph(columns, stock, variant);
  }
  const graph = build(naturalMoveVariants.full);
  return {
    tiers: {
      full: classifyNaturalGraph(graph),
      noEmpty: classifyNaturalGraph(build(naturalMoveVariants.noEmpty)),
      noPartial: classifyNaturalGraph(build(naturalMoveVariants.noPartial)),
      basic: classifyNaturalGraph(build(naturalMoveVariants.basic)),
    },
    safeTier: classifyNaturalGraph(
      restrictNaturalGraphToSafeFoundations(graph),
    ),
    graph,
  };
}

/** 素朴な局面の、読むモデルの山札（山札と捨て札の札）。 */
export function getNaturalPool(state: NaturalState): CardSet {
  return cardSetOf([...state.stockReversed, ...state.waste]);
}
