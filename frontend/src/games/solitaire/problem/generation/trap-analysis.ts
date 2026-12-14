import {
  COMPLETE_FOUNDATION_COUNT,
  countFoundationCards,
} from "@/games/solitaire/problem/generation/card-tables";
import {
  getNaturalPool,
  isSafeFoundationMove,
  type NaturalChild,
  type NaturalEdge,
  type NaturalGraph,
  type NaturalNode,
  type NaturalPlay,
  orderNaturalGraph,
  restrictNaturalGraphToSafeFoundations,
} from "@/games/solitaire/problem/generation/natural-graph";
import { ReadingOracle } from "@/games/solitaire/problem/generation/reading-model";

/** 札を読む。札の無い節点（問い合わせなかった節点）は解けないとみなす。打ち切りの札（`null`）はそのまま返す。 */
function readLabel(
  labels: ReadonlyMap<string, boolean | null>,
  key: string,
): boolean | null {
  const value = labels.get(key);
  return value === undefined ? false : value;
}

export type NaturalLabels = {
  nodes: ReadonlyMap<string, boolean | null>;
  stuck: ReadonlyMap<string, boolean | null>;
};

/**
 * 網の節点と詰んだ局面に、読むモデルで解けるかの札を付ける。
 * 1. 根（解けると確かめた配り方）から、解ける・打ち切りの節点の子に問い合わせる（素朴な手だけで勝ちへ行ける節点は問わない）。
 * 2. 問い合わせなかった節点は、解けない節点からしか来ないので解けない。
 * 3. 打ち切りを絞る: 解ける子を持つ節点は解ける（素朴な手は規則の手）。解けない節点の子は解けない。
 */
function labelNaturalGraph(
  graph: NaturalGraph,
  order: readonly string[],
  oracle: ReadingOracle,
): NaturalLabels {
  const { nodes, root } = graph;
  const anyWin = new Map<string, boolean>();
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const key = order[index]!;
    anyWin.set(
      key,
      nodes
        .get(key)!
        .edges.some(
          ({ child }) =>
            child.kind === "win" ||
            (child.kind === "node" && anyWin.get(child.key) === true),
        ),
    );
  }
  // 呼び出し前に解き筋を検証済みなので根には解ける札を付けられる。
  const label = new Map<string, boolean | null>([[root.key, true]]);
  const stuck = new Map<string, boolean | null>();
  for (const key of order) {
    if (readLabel(label, key) === false) {
      continue;
    }
    for (const { child } of nodes.get(key)!.edges) {
      if (child.kind === "win") {
        continue;
      }
      if (child.kind === "node") {
        if (!label.has(child.key)) {
          if (anyWin.get(child.key)) {
            label.set(child.key, true);
          } else {
            const state = nodes.get(child.key)!.state;
            label.set(
              child.key,
              oracle.query(state.tab, state.foundations, getNaturalPool(state)),
            );
          }
        }
      } else if (!stuck.has(child.key)) {
        const state = child.state;
        stuck.set(
          child.key,
          oracle.query(state.tab, state.foundations, getNaturalPool(state)),
        );
      }
    }
  }
  for (const key of order) {
    if (!label.has(key)) {
      label.set(key, false);
    }
  }
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const key = order[index]!;
    if (
      label.get(key) === null &&
      nodes
        .get(key)!
        .edges.some(
          ({ child }) =>
            child.kind === "win" ||
            (child.kind === "node" && label.get(child.key) === true) ||
            (child.kind === "stuck" && stuck.get(child.key) === true),
        )
    ) {
      label.set(key, true);
    }
  }
  for (const key of order) {
    if (label.get(key) !== false) {
      continue;
    }
    for (const { child } of nodes.get(key)!.edges) {
      if (child.kind === "node") {
        if (label.get(child.key) === null) {
          label.set(child.key, false);
        }
      } else if (child.kind === "stuck") {
        if ((stuck.get(child.key) ?? null) === null) {
          stuck.set(child.key, false);
        }
      }
    }
  }
  return { nodes: label, stuck };
}

export type SolitaireTrapDepths = {
  fine: {
    sure: number;
    possible: number;
    low: number | null;
    high: number | null;
  };
  choice: {
    sure: number;
    possible: number;
    low: number | null;
    high: number | null;
  };
};

function maxOrNull(values: readonly number[]): number | null {
  return values.length === 0 ? null : Math.max(...values);
}

function findLowestEnds(
  graph: NaturalGraph,
  order: readonly string[],
): Map<string, number> {
  const lowest = new Map<string, number>();
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const key = order[index]!;
    let low: number | null = null;
    for (const { child } of graph.nodes.get(key)!.edges) {
      const value =
        child.kind === "win"
          ? COMPLETE_FOUNDATION_COUNT
          : child.kind === "node"
            ? lowest.get(child.key)!
            : countFoundationCards(child.state.foundations);
      low = low === null ? value : Math.min(low, value);
    }
    lowest.set(key, low ?? COMPLETE_FOUNDATION_COUNT);
  }
  return lowest;
}

function measureTrapDepths(
  graph: NaturalGraph,
  labels: NaturalLabels,
): SolitaireTrapDepths {
  const { nodes, root } = graph;
  const order = orderNaturalGraph(graph);
  const lowest = findLowestEnds(graph, order);
  function labelOf(child: NaturalChild): boolean | null {
    if (child.kind === "win") {
      return true;
    }
    if (child.kind === "node") {
      return readLabel(labels.nodes, child.key);
    }
    return readLabel(labels.stuck, child.key);
  }
  function lowOf(child: NaturalChild): number {
    return child.kind === "win"
      ? COMPLETE_FOUNDATION_COUNT
      : child.kind === "node"
        ? lowest.get(child.key)!
        : countFoundationCards(child.state.foundations);
  }
  function foundationsOf(key: string): number {
    return countFoundationCards(nodes.get(key)!.state.foundations);
  }

  const fineSure: number[] = [];
  const finePossible: number[] = [];
  for (const key of order) {
    const nodeLabel = readLabel(labels.nodes, key);
    if (nodeLabel === false) {
      continue;
    }
    const start = foundationsOf(key);
    for (const { child } of nodes.get(key)!.edges) {
      const childLabel = labelOf(child);
      if (childLabel === true) {
        continue;
      }
      const depth = lowOf(child) - start;
      if (nodeLabel === true && childLabel === false) {
        fineSure.push(depth);
      }
      finePossible.push(depth);
    }
  }

  // 鎖からの下限: 選ぶ所（違う局面へ進む手が2つ以上ある節点か根）から、置ける手が1つだけの局面の手をたどった鎖の両端が
  // 確かに解ける・解けないなら、鎖の中に本当の致命の手があり、その G は鎖の最後の局面から数えた値以上。
  const chainLowerBounds: number[] = [];
  for (const key of order) {
    const edges = nodes.get(key)!.edges;
    if (edges.length < 2 && key !== root.key) {
      continue;
    }
    const nodeLabel = readLabel(labels.nodes, key);
    const seen = new Set<string>();
    for (const { child } of edges) {
      let last = key;
      let current = child;
      while (current.kind === "node") {
        const next = nodes.get(current.key)!.edges;
        if (next.length !== 1) {
          break;
        }
        last = current.key;
        current = next[0]!.child;
      }
      const pair = `${current.key}\n${last}`;
      if (seen.has(pair)) {
        continue;
      }
      seen.add(pair);
      if (nodeLabel === false) {
        continue;
      }
      if (nodeLabel === true && labelOf(current) === false) {
        chainLowerBounds.push(lowOf(current) - foundationsOf(last));
      }
    }
  }
  const fineLowCandidates = [...fineSure, ...chainLowerBounds];

  const destination = new Map<string, NaturalChild>();
  const realChoices = new Set<string>();
  function destinationOf(child: NaturalChild): NaturalChild {
    return child.kind === "node" ? destination.get(child.key)! : child;
  }
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const key = order[index]!;
    const targets = new Map<string, NaturalChild>();
    for (const { child } of nodes.get(key)!.edges) {
      const target = destinationOf(child);
      targets.set(target.key, target);
    }
    if (targets.size >= 2) {
      realChoices.add(key);
      destination.set(key, { kind: "node", key });
    } else {
      destination.set(key, targets.values().next().value!);
    }
  }
  if (root.kind === "node" && nodes.has(root.key)) {
    realChoices.add(root.key);
  }
  const choiceSure: number[] = [];
  const choicePossible: number[] = [];
  for (const key of order) {
    if (!realChoices.has(key)) {
      continue;
    }
    const nodeLabel = readLabel(labels.nodes, key);
    if (nodeLabel === false) {
      continue;
    }
    const targets = new Map<string, NaturalChild>();
    for (const { child } of nodes.get(key)!.edges) {
      const target =
        child.kind === "node" ? destination.get(child.key)! : child;
      targets.set(target.key, target);
    }
    const start = foundationsOf(key);
    for (const target of targets.values()) {
      const targetLabel = labelOf(target);
      if (targetLabel === true) {
        continue;
      }
      const depth = lowOf(target) - start;
      choicePossible.push(depth);
      if (nodeLabel === true && targetLabel === false) {
        choiceSure.push(depth);
      }
    }
  }

  return {
    fine: {
      sure: fineSure.length,
      possible: finePossible.length,
      low: maxOrNull(fineLowCandidates),
      high: maxOrNull(finePossible),
    },
    choice: {
      sure: choiceSure.length,
      possible: choicePossible.length,
      low: maxOrNull(choiceSure),
      high: maxOrNull(choicePossible),
    },
  };
}

// 調査版7の有限探索と同じ上限を使う。
const SOLITAIRE_ORACLE_QUERY_LIMIT = 40_000;
const SOLITAIRE_ORACLE_BUDGET = 2_000_000;

export type NaturalTraps = {
  all: SolitaireTrapDepths;
  safe: SolitaireTrapDepths | null;
  labels: NaturalLabels;
  oracle: { queries: number; nodes: number; unknown: number };
};

export function analyzeNaturalTraps({
  graph,
  safeTier,
}: NaturalPlay): NaturalTraps {
  const oracle = new ReadingOracle(
    SOLITAIRE_ORACLE_QUERY_LIMIT,
    SOLITAIRE_ORACLE_BUDGET,
  );
  const labels = labelNaturalGraph(graph, orderNaturalGraph(graph), oracle);
  const all = measureTrapDepths(graph, labels);
  const safe =
    safeTier === 2 || safeTier === 3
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

export type SolitaireTrapWork = {
  depth: number;
  moves: number;
  forcedPlacements: number;
  safePlacements: number;
  chosenPlacements: number;
};

type TrapPath = Omit<SolitaireTrapWork, "depth"> & { low: number };

function extendTrapPath(
  edge: NaturalEdge,
  node: NaturalNode,
  path: TrapPath,
): TrapPath {
  const placement =
    edge.move.type === "TF" ||
    edge.move.type === "WF" ||
    edge.move.type === "PF";
  const forced = node.edges.length < 2;
  const safe = isSafeFoundationMove(edge.move, node.state);
  return {
    low: path.low,
    moves: path.moves + 1,
    forcedPlacements: path.forcedPlacements + (placement && forced ? 1 : 0),
    safePlacements: path.safePlacements + (placement && safe ? 1 : 0),
    chosenPlacements:
      path.chosenPlacements + (placement && !forced && !safe ? 1 : 0),
  };
}

// 分類に使わない検査A5用。作業量とGを比較するため同じ実在する続け方の上で数える。
export function measureTrapWork(
  graph: NaturalGraph,
  labels: NaturalLabels,
): SolitaireTrapWork | null {
  const { nodes } = graph;
  const order = orderNaturalGraph(graph);
  const paths = new Map<string, TrapPath>();
  function pathOf(child: NaturalChild): TrapPath {
    if (child.kind === "node") {
      return paths.get(child.key)!;
    }
    return {
      low:
        child.kind === "win"
          ? COMPLETE_FOUNDATION_COUNT
          : countFoundationCards(child.state.foundations),
      moves: 0,
      forcedPlacements: 0,
      safePlacements: 0,
      chosenPlacements: 0,
    };
  }
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const key = order[index]!;
    const node = nodes.get(key)!;
    let best: TrapPath | null = null;
    for (const edge of node.edges) {
      const path = extendTrapPath(edge, node, pathOf(edge.child));
      if (
        best === null ||
        path.low < best.low ||
        (path.low === best.low && path.moves < best.moves)
      ) {
        best = path;
      }
    }
    paths.set(key, best!);
  }
  let work: SolitaireTrapWork | null = null;
  for (const key of order) {
    if (readLabel(labels.nodes, key) !== true) {
      continue;
    }
    const node = nodes.get(key)!;
    const start = countFoundationCards(node.state.foundations);
    for (const edge of node.edges) {
      const { child } = edge;
      const childLabel =
        child.kind === "win"
          ? true
          : readLabel(
              child.kind === "node" ? labels.nodes : labels.stuck,
              child.key,
            );
      if (childLabel !== false) {
        continue;
      }
      const { low, ...path } = extendTrapPath(edge, node, pathOf(child));
      const depth = low - start;
      if (
        work === null ||
        depth > work.depth ||
        (depth === work.depth && path.moves > work.moves)
      ) {
        work = { depth, ...path };
      }
    }
  }
  return work;
}
