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

export type NaturalState = {
  key: string;
  tab: readonly (readonly number[])[];
  foundations: readonly number[];
  stockReversed: readonly number[];
  waste: readonly number[];
};

export type NaturalMove =
  | { type: "TF"; from: number }
  | { type: "WF" }
  | { type: "TT"; from: number; at: number; to: number }
  | { type: "WT"; to: number }
  | { type: "PF"; from: number; at: number; to: number };

type NaturalMoveVariant = {
  empty: boolean;
  partialToFoundation: boolean;
};

export type NaturalChild =
  | { kind: "win"; key: "win" }
  | { kind: "stuck"; key: string; state: NaturalState }
  | { kind: "node"; key: string };

export type NaturalEdge = { move: NaturalMove; child: NaturalChild };

export type NaturalNode = {
  state: NaturalState;
  edges: readonly NaturalEdge[];
};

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
  // 列の位置を局面の同一性に含めない。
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

// 調査版7の探索を再現するため、手の生成順を揃える。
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
    // 調査コードの_nat_advanceに合わせて余分にめくる。巡回内で調べた局面が再び現れるだけなので詰み判定は変わらない。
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

export const NATURAL_GRAPH_NODE_LIMIT = 400_000;

// 素朴な手では「組札の枚数×3＋正しく重なった組−正しくない組＋列の札の数」が増えるため、網は非循環になる。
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
    // めくりを済ませた局面だけを節点にし、調査版7の生成順を保つ。節点順は読むモデルの有限探索の打ち切りに影響し得る。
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

// 網が非循環なので、親から子へ向かう位相順を取れる。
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

export type NaturalTier = 1 | 2 | 3;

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

const naturalMoveVariants = {
  full: { empty: true, partialToFoundation: true },
  noEmpty: { empty: false, partialToFoundation: true },
  noPartial: { empty: true, partialToFoundation: false },
  basic: { empty: false, partialToFoundation: false },
} as const satisfies Record<string, NaturalMoveVariant>;

type NaturalMoveVariantName = keyof typeof naturalMoveVariants;

export type NaturalPlay = {
  tiers: Record<NaturalMoveVariantName, NaturalTier | null>;
  safeTier: NaturalTier | null;
  graph: NaturalGraph;
};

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

export function getNaturalPool(state: NaturalState): CardSet {
  return cardSetOf([...state.stockReversed, ...state.waste]);
}
