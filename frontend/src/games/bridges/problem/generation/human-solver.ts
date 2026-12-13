import {
  applyBridgeCrossings,
  areAllBridgeComponentsJoined,
  type BridgeBounds,
  BridgesContradiction,
  type BridgesSolverContext,
  canBridgesStillConnect,
  checkBridgeCounts,
  copyBridgeBounds,
  createBridgesSolverContext,
  createInitialBridgeBounds,
  findBridgeComponentRoots,
  isEveryEdgeDecided,
} from "@/games/bridges/problem/generation/bridge-bounds";
import {
  type BridgesBoard,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";

export const bridgesReasoningTiers = [
  "A1",
  "A2",
  "C1p",
  "C1g",
  "C3",
  "D",
  "T",
] as const;

export type BridgesReasoningTier = (typeof bridgesReasoningTiers)[number];

const OPENING_SATURATION_MINIMUM_CLUE = 3;

export const BRIDGES_SHARP_ROUND_EDGE_LIMIT = 2;

export const bridgesConnectivityTiers = [
  "C1p",
  "C1g",
  "C3",
  "D",
] as const satisfies readonly BridgesReasoningTier[];

export type BridgesReasoningRound = {
  tier: BridgesReasoningTier;
  edgeCount: number;
  edges: readonly number[];
  readsGroup: boolean;
  readsCount: boolean;
  lowersUpper: boolean;
  readsIsolation: boolean;
  readsClosure: boolean;
  lowersUpperByReading: boolean;
  decidedRatio: number;
  separated: boolean;
};

export const BRIDGES_LOOKAHEAD_ISOLATION_LIMIT = 4;

export const BRIDGES_LOOKAHEAD_CLOSED_GROUP_LIMIT = 7;
export const BRIDGES_LOOKAHEAD_REMAINING_LIMIT = 5;

function isVisibleGroup(groupSize: number, islandCount: number): boolean {
  return (
    groupSize <= BRIDGES_LOOKAHEAD_CLOSED_GROUP_LIMIT ||
    islandCount - groupSize <= BRIDGES_LOOKAHEAD_REMAINING_LIMIT
  );
}

export type BridgesHumanSolveStatus = "solved" | "stuck" | "contradiction";

/**
 * - `rounds`: 手詰まりごとに使った段の記録。順に並ぶ。
 * - `crossingBlockCount`: 交差で行き先が消えた所の数。
 * - `bridges`: 解き終えた（止まった）ときの、辺ごとの決まった本数の下限。`solved` なら解。
 * - `decidedEdgeRatio`・`undecidedEdgeRatio`: 本数が決まった辺・決まらない辺の割合。辺が無ければ 1・0。
 *   割り算の丸めを境界の比べに持ち込まないよう、両方を数から求める。
 */
export type BridgesHumanSolveTrace = {
  status: BridgesHumanSolveStatus;
  rounds: readonly BridgesReasoningRound[];
  crossingBlockCount: number;
  bridges: readonly number[];
  decidedEdgeRatio: number;
  undecidedEdgeRatio: number;
};

type Deductions = Map<number, readonly [number, number]>;

function tighten(
  deductions: Deductions,
  { lower, upper }: BridgeBounds,
  edge: number,
  atLeast: number,
  atMost: number,
): void {
  const [currentLower, currentUpper] = deductions.get(edge) ?? [
    lower[edge]!,
    upper[edge]!,
  ];
  deductions.set(edge, [
    Math.max(currentLower, atLeast),
    Math.min(currentUpper, atMost),
  ]);
}

function sumOver(edges: readonly number[], values: readonly number[]): number {
  let total = 0;
  for (const edge of edges) {
    total += values[edge]!;
  }
  return total;
}

function deduceExactCounts(
  { network, endpoints, clues }: BridgesSolverContext,
  bounds: BridgeBounds,
): Deductions {
  const deductions: Deductions = new Map();
  const { lower, upper } = bounds;
  const remaining = network.islandEdges.map(
    (edges, island) => clues[island]! - sumOver(edges, lower),
  );
  const caps = endpoints.map(([from, to], edge) =>
    Math.min(
      upper[edge]!,
      lower[edge]! + remaining[from]!,
      lower[edge]! + remaining[to]!,
    ),
  );
  for (const [edge, cap] of caps.entries()) {
    if (cap < upper[edge]!) {
      tighten(deductions, bounds, edge, lower[edge]!, cap);
    }
  }
  for (const [island, edges] of network.islandEdges.entries()) {
    if (sumOver(edges, caps) !== clues[island]) {
      continue;
    }
    for (const edge of edges) {
      if (lower[edge]! < caps[edge]!) {
        tighten(deductions, bounds, edge, caps[edge]!, caps[edge]!);
      }
    }
  }
  return deductions;
}

function deduceRequiredCounts(
  { network, clues }: BridgesSolverContext,
  bounds: BridgeBounds,
): Deductions {
  const deductions: Deductions = new Map();
  const { lower, upper } = bounds;
  for (const [island, edges] of network.islandEdges.entries()) {
    const clue = clues[island]!;
    const lowerSum = sumOver(edges, lower);
    const upperSum = sumOver(edges, upper);
    for (const edge of edges) {
      const atLeast = clue - (upperSum - upper[edge]!);
      const atMost = clue - (lowerSum - lower[edge]!);
      if (atLeast > lower[edge]! || atMost < upper[edge]!) {
        tighten(
          deductions,
          bounds,
          edge,
          Math.max(lower[edge]!, atLeast),
          Math.min(upper[edge]!, atMost),
        );
      }
    }
  }
  return deductions;
}

function deduceUnclosedGroups(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
  pairOnly: boolean,
): Deductions {
  const deductions: Deductions = new Map();
  const { network, endpoints, clues } = context;
  const { lower, upper } = bounds;
  const components = findBridgeComponentRoots(context, lower);
  const islandCount = components.length;
  const memberCounts = new Map<number, number>();
  const remaining = new Map<number, number>();
  for (const [island, root] of components.entries()) {
    memberCounts.set(root, (memberCounts.get(root) ?? 0) + 1);
    remaining.set(
      root,
      (remaining.get(root) ?? 0) +
        clues[island]! -
        sumOver(network.islandEdges[island]!, lower),
    );
  }
  for (const [edge, [from, to]] of endpoints.entries()) {
    if (lower[edge]! >= upper[edge]!) {
      continue;
    }
    const fromRoot = components[from]!;
    const toRoot = components[to]!;
    const joined = fromRoot !== toRoot;
    const groupSize =
      memberCounts.get(fromRoot)! + (joined ? memberCounts.get(toRoot)! : 0);
    if (
      groupSize >= islandCount ||
      pairOnly !== (groupSize === 2) ||
      !isVisibleGroup(groupSize, islandCount)
    ) {
      continue;
    }
    const groupRemaining =
      remaining.get(fromRoot)! + (joined ? remaining.get(toRoot)! : 0);
    for (let count = lower[edge]! + 1; count <= upper[edge]!; count += 1) {
      if (groupRemaining - 2 * (count - lower[edge]!) === 0) {
        tighten(deductions, bounds, edge, lower[edge]!, count - 1);
        break;
      }
    }
  }
  return deductions;
}

function deduceOnlyPassages(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
): Deductions {
  const deductions: Deductions = new Map();
  const { lower, upper } = bounds;
  for (const edge of upper.keys()) {
    if (
      lower[edge] === 0 &&
      upper[edge]! > 0 &&
      !canBridgesStillConnect(context, upper, edge)
    ) {
      tighten(deductions, bounds, edge, 1, upper[edge]!);
    }
  }
  return deductions;
}

function tryBlockCrossings(
  { network }: BridgesSolverContext,
  { lower, upper }: BridgeBounds,
  edge: number,
): boolean {
  for (const crossing of network.crossingEdges[edge]!) {
    if (lower[crossing]! > 0) {
      return false;
    }
    upper[crossing] = 0;
  }
  return true;
}

function violatesCount(
  { network, clues }: BridgesSolverContext,
  { lower, upper }: BridgeBounds,
  island: number,
): boolean {
  const edges = network.islandEdges[island]!;
  const clue = clues[island]!;
  return sumOver(edges, lower) > clue || sumOver(edges, upper) < clue;
}

type LookaheadFailure = "count" | "closed-pair" | "closed-group" | "isolated";

function findSmallestClosedGroup(
  context: BridgesSolverContext,
  lower: readonly number[],
): number | null {
  const { network, clues } = context;
  const components = findBridgeComponentRoots(context, lower);
  const sizes = new Map<number, number>();
  const remaining = new Map<number, number>();
  for (const [island, root] of components.entries()) {
    sizes.set(root, (sizes.get(root) ?? 0) + 1);
    remaining.set(
      root,
      (remaining.get(root) ?? 0) +
        clues[island]! -
        sumOver(network.islandEdges[island]!, lower),
    );
  }
  let smallest: number | null = null;
  for (const [root, size] of sizes) {
    if (
      size < components.length &&
      remaining.get(root) === 0 &&
      isVisibleGroup(size, components.length)
    ) {
      smallest = Math.min(smallest ?? size, size);
    }
  }
  return smallest;
}

function findSmallestSeparatedPiece(
  { board, endpoints }: BridgesSolverContext,
  upper: readonly number[],
): number | null {
  const parent = board.islands.map((_, island) => island);
  function find(island: number): number {
    let root = island;
    while (parent[root] !== root) {
      parent[root] = parent[parent[root]!]!;
      root = parent[root]!;
    }
    return root;
  }
  for (const [edge, [from, to]] of endpoints.entries()) {
    if (upper[edge]! > 0) {
      parent[find(from)] = find(to);
    }
  }
  const sizes = new Map<number, number>();
  for (const island of board.islands.keys()) {
    const root = find(island);
    sizes.set(root, (sizes.get(root) ?? 0) + 1);
  }
  return sizes.size > 1 ? Math.min(...sizes.values()) : null;
}

/**
 * 1手の先読み: 辺 `edge` の範囲を仮に `assumed` にし、交差と両端の島だけを1段進めて、本数・閉じた組・孤立が破れるか。
 * 1段進めるのは、両端の島が埋まる所だけ（足りた島の他の行き先は0本、行き先ごとの上限の合計が数字と同じなら全部上限）。
 * 本数の破れは、仮に決めた辺と1段で変わった辺の両端の島と、架かると決まった辺と交わる辺の両端の島で見る。
 * 閉じた組は、組か外に残る島の少ない側を見渡せるときだけ見る（`findSmallestClosedGroup`）。孤立は、残りとつながらなくなる
 * まとまりが `BRIDGES_LOOKAHEAD_ISOLATION_LIMIT` 以下の島のときだけ見る。破れなければ `null`。
 */
function failsAfterOneStep(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
  edge: number,
  assumed: { lower?: number; upper?: number },
): LookaheadFailure | null {
  const { network, endpoints, clues } = context;
  const trial = copyBridgeBounds(bounds);
  const { lower, upper } = trial;
  lower[edge] = assumed.lower ?? lower[edge]!;
  upper[edge] = assumed.upper ?? upper[edge]!;
  if (lower[edge]! > upper[edge]!) {
    return "count";
  }
  const touched = new Set<number>();
  function touch(changed: number) {
    for (const island of endpoints[changed]!) {
      touched.add(island);
    }
  }
  function blockAndTouch(decided: number): boolean {
    if (!tryBlockCrossings(context, trial, decided)) {
      return false;
    }
    for (const crossing of network.crossingEdges[decided]!) {
      touch(crossing);
    }
    return true;
  }
  touch(edge);
  if (lower[edge]! > 0 && !blockAndTouch(edge)) {
    return "count";
  }
  for (const island of endpoints[edge]!) {
    const edges = network.islandEdges[island]!;
    const clue = clues[island]!;
    if (sumOver(edges, lower) === clue) {
      for (const other of edges) {
        if (upper[other] !== lower[other]) {
          upper[other] = lower[other]!;
          touch(other);
        }
      }
    } else if (sumOver(edges, upper) === clue) {
      for (const other of edges) {
        if (lower[other] !== upper[other]) {
          lower[other] = upper[other]!;
          touch(other);
          if (lower[other]! > 0 && !blockAndTouch(other)) {
            return "count";
          }
        }
      }
    }
  }
  for (const island of touched) {
    if (violatesCount(context, trial, island)) {
      return "count";
    }
  }
  const closed = findSmallestClosedGroup(context, lower);
  if (closed !== null) {
    return closed === 2 ? "closed-pair" : "closed-group";
  }
  const separated = findSmallestSeparatedPiece(context, upper);
  return separated !== null && separated <= BRIDGES_LOOKAHEAD_ISOLATION_LIMIT
    ? "isolated"
    : null;
}

function deduceByLookahead(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
): Deductions {
  const deductions: Deductions = new Map();
  const { lower, upper } = bounds;
  for (const edge of upper.keys()) {
    if (lower[edge]! >= upper[edge]!) {
      continue;
    }
    for (let count = lower[edge]! + 1; count <= upper[edge]!; count += 1) {
      if (failsAfterOneStep(context, bounds, edge, { lower: count }) !== null) {
        tighten(deductions, bounds, edge, lower[edge]!, count - 1);
        break;
      }
    }
    for (let count = upper[edge]! - 1; count >= lower[edge]!; count -= 1) {
      if (failsAfterOneStep(context, bounds, edge, { upper: count }) !== null) {
        tighten(deductions, bounds, edge, count + 1, upper[edge]!);
        break;
      }
    }
  }
  return deductions;
}

function classifyLookahead(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
  deductions: readonly [number, readonly [number, number]][],
): Pick<
  BridgesReasoningRound,
  | "readsGroup"
  | "readsCount"
  | "lowersUpper"
  | "readsIsolation"
  | "readsClosure"
  | "lowersUpperByReading"
> {
  const failures: LookaheadFailure[] = [];
  let lowersUpper = false;
  let lowersUpperByReading = false;
  for (const [edge, [atLeast, atMost]] of deductions) {
    if (atLeast > bounds.lower[edge]!) {
      const failure = failsAfterOneStep(context, bounds, edge, {
        upper: atLeast - 1,
      });
      if (failure !== null) {
        failures.push(failure);
      }
    }
    if (atMost < bounds.upper[edge]!) {
      lowersUpper = true;
      const failure = failsAfterOneStep(context, bounds, edge, {
        lower: atMost + 1,
      });
      if (failure !== null) {
        failures.push(failure);
        lowersUpperByReading ||= failure !== "isolated";
      }
    }
  }
  return {
    readsGroup: failures.some(
      (failure) => failure === "closed-group" || failure === "isolated",
    ),
    readsCount: failures.includes("count"),
    lowersUpper,
    readsIsolation: failures.includes("isolated"),
    readsClosure: failures.some(
      (failure) => failure === "closed-group" || failure === "closed-pair",
    ),
    lowersUpperByReading,
  };
}

const noLookahead = {
  readsGroup: false,
  readsCount: false,
  lowersUpper: false,
  readsIsolation: false,
  readsClosure: false,
  lowersUpperByReading: false,
} as const;

function splitIntoSpots(
  { network, endpoints }: BridgesSolverContext,
  deductions: readonly [number, readonly [number, number]][],
): [number, readonly [number, number]][][] {
  const neighborhoods = deductions.map(([edge]) => {
    const islands = new Set<number>(endpoints[edge]);
    for (const island of endpoints[edge]!) {
      for (const other of network.islandEdges[island]!) {
        for (const neighbor of endpoints[other]!) {
          islands.add(neighbor);
        }
      }
    }
    return islands;
  });
  const parents = deductions.map((_, index) => index);
  const find = (index: number): number => {
    while (parents[index] !== index) {
      index = parents[index]!;
    }
    return index;
  };
  for (let left = 0; left < deductions.length; left += 1) {
    for (let right = left + 1; right < deductions.length; right += 1) {
      const [rightEdge] = deductions[right]!;
      if (
        endpoints[rightEdge]!.some((island) => neighborhoods[left]!.has(island))
      ) {
        parents[find(right)] = find(left);
      }
    }
  }
  const spots = new Map<number, [number, readonly [number, number]][]>();
  for (const [index, deduction] of deductions.entries()) {
    const root = find(index);
    spots.set(root, [...(spots.get(root) ?? []), [...deduction]]);
  }
  return [...spots.values()];
}

function countDecidedRatio({ lower, upper }: BridgeBounds): number {
  return (
    lower.filter((atLeast, edge) => atLeast === upper[edge]).length /
    Math.max(1, lower.length)
  );
}

type SolveLog = {
  rounds: BridgesReasoningRound[];
  crossingBlockCount: number;
};

function applyCrossingsCountingBlocks(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
): number {
  const before = [...bounds.upper];
  applyBridgeCrossings(context, bounds);
  const { network, endpoints, clues } = context;
  function lacks(island: number) {
    return sumOver(network.islandEdges[island]!, bounds.lower) < clues[island]!;
  }
  return before.filter(
    (upper, edge) =>
      upper > 0 && bounds.upper[edge] === 0 && endpoints[edge]!.every(lacks),
  ).length;
}

const deductionTiers = [
  ["A1", deduceExactCounts],
  ["A2", deduceRequiredCounts],
  ["C1p", (context, bounds) => deduceUnclosedGroups(context, bounds, true)],
  ["C1g", (context, bounds) => deduceUnclosedGroups(context, bounds, false)],
  ["C3", deduceOnlyPassages],
  ["D", deduceByLookahead],
] as const satisfies readonly (readonly [
  Exclude<BridgesReasoningTier, "T">,
  (context: BridgesSolverContext, bounds: BridgeBounds) => Deductions,
])[];

function deduceByTier(
  tier: Exclude<BridgesReasoningTier, "T">,
  context: BridgesSolverContext,
  bounds: BridgeBounds,
): Deductions {
  const [, deduce] = deductionTiers.find(([name]) => name === tier)!;
  return deduce(context, bounds);
}

function tierRank(tier: BridgesReasoningTier): number {
  return bridgesReasoningTiers.indexOf(tier);
}

function listEffectiveDeductions(
  deductions: Deductions,
  { lower, upper }: BridgeBounds,
): [number, readonly [number, number]][] {
  return [...deductions].filter(
    ([edge, [atLeast, atMost]]) =>
      atLeast !== lower[edge] || atMost !== upper[edge],
  );
}

/**
 * 試し置き: 未決の辺を順に、その辺の各本数を仮に決めて A1〜D で進め、矛盾した本数を外す。
 * 外せる本数のある最初の辺だけを返し、試し置きは1手ずつ数える。
 */
function deduceByTrial(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
  options: BridgesHumanSolveOptions,
): Deductions {
  const { lower, upper } = bounds;
  for (const edge of upper.keys()) {
    if (lower[edge]! >= upper[edge]!) {
      continue;
    }
    let atLeast = lower[edge]!;
    let atMost = upper[edge]!;
    let excluded = false;
    for (let count = lower[edge]!; count <= upper[edge]!; count += 1) {
      const trial = copyBridgeBounds(bounds);
      trial.lower[edge] = count;
      trial.upper[edge] = count;
      try {
        runTiers(context, trial, "D", null, options);
        if (
          isEveryEdgeDecided(trial) &&
          !areAllBridgeComponentsJoined(context, trial.lower)
        ) {
          throw new BridgesContradiction();
        }
      } catch (error) {
        if (!(error instanceof BridgesContradiction)) {
          throw error;
        }
        excluded = true;
        if (count === atLeast) {
          atLeast += 1;
        }
        if (count === atMost) {
          atMost -= 1;
        }
      }
    }
    if (excluded) {
      return new Map([[edge, [atLeast, atMost]]]);
    }
  }
  return new Map();
}

function mergeDeductions(
  deductions: readonly [number, readonly [number, number]][],
): [number, readonly [number, number]][] {
  const merged = new Map<number, readonly [number, number]>();
  for (const [edge, [atLeast, atMost]] of deductions) {
    const current = merged.get(edge);
    merged.set(
      edge,
      current
        ? [Math.max(current[0], atLeast), Math.min(current[1], atMost)]
        : [atLeast, atMost],
    );
  }
  return [...merged];
}

type BridgesHumanSolveOptions = {
  closingTiersTogether: boolean;
};

const defaultHumanSolveOptions: BridgesHumanSolveOptions = {
  closingTiersTogether: true,
};

function isReachedByCountReasoning(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
  own: readonly [number, readonly [number, number]][],
  merged: readonly [number, readonly [number, number]][],
): boolean {
  const ownRanges = new Map(own);
  if (
    merged.every(([edge, [atLeast, atMost]]) => {
      const range = ownRanges.get(edge);
      return range?.[0] === atLeast && range[1] === atMost;
    })
  ) {
    return true;
  }
  const trial = copyBridgeBounds(bounds);
  for (const [edge, [atLeast, atMost]] of own) {
    trial.lower[edge] = atLeast;
    trial.upper[edge] = atMost;
  }
  try {
    runTiers(context, trial, "A2", null);
  } catch (error) {
    if (!(error instanceof BridgesContradiction)) {
      throw error;
    }
    return false;
  }
  return merged.every(
    ([edge, [atLeast, atMost]]) =>
      trial.lower[edge]! >= atLeast && trial.upper[edge]! <= atMost,
  );
}

/**
 * `maximumTier` までの段で、全辺が決まるか手詰まるまで進める。全辺が決まれば `true`。
 * 各手詰まりでは、低い段から順に、範囲を狭められる最初の段を盤面全体へ同時に当てる。適用の順に依らない。
 * C1p で進める手詰まりでは、`options.closingTiersTogether` なら C1g も一緒に見る。C1p を当てて数字の読みで止まるまで進めても
 * 届かない狭め方が C1g にあるときだけ、両方を当てて段を C1g と記録する。届くなら C1p だけを当てる。
 */
function runTiers(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
  maximumTier: BridgesReasoningTier,
  log: SolveLog | null,
  options: BridgesHumanSolveOptions = defaultHumanSolveOptions,
): boolean {
  const limit = tierRank(maximumTier);
  for (;;) {
    const blocked = applyCrossingsCountingBlocks(context, bounds);
    if (log !== null) {
      log.crossingBlockCount += blocked;
    }
    checkBridgeCounts(context, bounds);
    if (isEveryEdgeDecided(bounds)) {
      return true;
    }
    let progressed = false;
    for (const [tier, deduce] of deductionTiers) {
      if (tierRank(tier) > limit) {
        break;
      }
      const effective = listEffectiveDeductions(
        deduce(context, bounds),
        bounds,
      );
      if (effective.length === 0) {
        continue;
      }
      const together =
        options.closingTiersTogether &&
        tier === "C1p" &&
        tierRank("C1g") <= limit
          ? listEffectiveDeductions(
              deduceByTier("C1g", context, bounds),
              bounds,
            )
          : [];
      const merged = mergeDeductions([...effective, ...together]);
      const needsGroups =
        tier === "C1p" &&
        !isReachedByCountReasoning(context, bounds, effective, merged);
      const applied = tier === "C1p" && !needsGroups ? effective : merged;
      const decidedRatio = countDecidedRatio(bounds);
      const spots =
        log !== null && tier === "D"
          ? splitIntoSpots(context, applied).map((spot) => ({
              spot,
              ...classifyLookahead(context, bounds, spot),
            }))
          : [
              {
                spot: applied,
                ...noLookahead,
              },
            ];
      for (const [edge, [atLeast, atMost]] of applied) {
        if (atLeast > atMost) {
          throw new BridgesContradiction();
        }
        bounds.lower[edge] = atLeast;
        bounds.upper[edge] = atMost;
      }
      for (const [index, { spot, ...kinds }] of spots.entries()) {
        log?.rounds.push({
          tier: needsGroups ? "C1g" : tier,
          edgeCount: spot.length,
          edges: spot.map(([edge]) => edge),
          ...kinds,
          decidedRatio,
          separated: index > 0,
        });
      }
      progressed = true;
      break;
    }
    if (progressed) {
      continue;
    }
    if (limit < tierRank("T")) {
      return false;
    }
    const trialDeductions = deduceByTrial(context, bounds, options);
    if (trialDeductions.size === 0) {
      return false;
    }
    const decidedRatio = countDecidedRatio(bounds);
    for (const [edge, [atLeast, atMost]] of trialDeductions) {
      bounds.lower[edge] = atLeast;
      bounds.upper[edge] = atMost;
    }
    log?.rounds.push({
      tier: "T",
      edgeCount: trialDeductions.size,
      edges: [...trialDeductions.keys()],
      ...noLookahead,
      decidedRatio,
      separated: false,
    });
  }
}

export const BRIDGES_LOOKAHEAD_CHAIN_GAP = 3;

export function countBridgesCountReadingPhases(
  rounds: readonly Pick<BridgesReasoningRound, "tier">[],
): number {
  let phases = 0;
  let inPhaseWithCount = false;
  for (const { tier } of rounds) {
    if (tier === "A1" || tier === "A2") {
      if (tier === "A2" && !inPhaseWithCount) {
        phases += 1;
        inPhaseWithCount = true;
      }
      continue;
    }
    inPhaseWithCount = false;
  }
  return phases;
}

export type BridgesLookaheadSummary = {
  lookaheads: readonly Pick<
    BridgesReasoningRound,
    | "readsGroup"
    | "readsCount"
    | "lowersUpper"
    | "readsIsolation"
    | "readsClosure"
    | "lowersUpperByReading"
  >[];
  mergedRoundCount: number;
  spotCount: number;
  longestChain: number;
};

export function summarizeBridgesLookaheads(
  rounds: readonly BridgesReasoningRound[],
): BridgesLookaheadSummary {
  const lookaheads: {
    readsGroup: boolean;
    readsCount: boolean;
    lowersUpper: boolean;
    readsIsolation: boolean;
    readsClosure: boolean;
    lowersUpperByReading: boolean;
  }[] = [];
  let mergedRoundCount = 0;
  let spotCount = 0;
  let chain = 0;
  let longestChain = 0;
  let sinceLookahead: number | null = null;
  let previousEdges = new Set<number>();
  for (const round of rounds) {
    if (round.tier !== "D") {
      if (sinceLookahead !== null) {
        sinceLookahead += round.edgeCount;
      }
      continue;
    }
    const continues =
      !round.separated &&
      sinceLookahead !== null &&
      sinceLookahead <= BRIDGES_LOOKAHEAD_CHAIN_GAP;
    const current = lookaheads.at(-1);
    if (
      continues &&
      current !== undefined &&
      round.edges.some((edge) => previousEdges.has(edge))
    ) {
      mergedRoundCount += 1;
      current.readsGroup ||= round.readsGroup;
      current.readsCount ||= round.readsCount;
      current.lowersUpper ||= round.lowersUpper;
      current.readsIsolation ||= round.readsIsolation;
      current.readsClosure ||= round.readsClosure;
      current.lowersUpperByReading ||= round.lowersUpperByReading;
      previousEdges = new Set([...previousEdges, ...round.edges]);
    } else {
      lookaheads.push({
        readsGroup: round.readsGroup,
        readsCount: round.readsCount,
        lowersUpper: round.lowersUpper,
        readsIsolation: round.readsIsolation,
        readsClosure: round.readsClosure,
        lowersUpperByReading: round.lowersUpperByReading,
      });
      chain = continues ? chain + 1 : 1;
      spotCount += continues ? 0 : 1;
      previousEdges = new Set(round.edges);
    }
    longestChain = Math.max(longestChain, chain);
    sinceLookahead = 0;
  }
  return { lookaheads, mergedRoundCount, spotCount, longestChain };
}

export function traceBridgesHumanSolve(
  board: BridgesBoard,
  maximumTier: BridgesReasoningTier = "T",
): BridgesHumanSolveTrace {
  return traceHumanSolve(board, maximumTier, defaultHumanSolveOptions);
}

function traceHumanSolve(
  board: BridgesBoard,
  maximumTier: BridgesReasoningTier,
  options: BridgesHumanSolveOptions,
): BridgesHumanSolveTrace {
  const context = createBridgesSolverContext(board);
  const bounds = createInitialBridgeBounds(context);
  const log: SolveLog = { rounds: [], crossingBlockCount: 0 };
  const { rounds } = log;
  const edgeCount = bounds.lower.length;
  let solved: boolean;
  try {
    solved = runTiers(context, bounds, maximumTier, log, options);
  } catch (error) {
    if (!(error instanceof BridgesContradiction)) {
      throw error;
    }
    return {
      status: "contradiction",
      rounds,
      crossingBlockCount: log.crossingBlockCount,
      bridges: bounds.lower,
      decidedEdgeRatio: 0,
      undecidedEdgeRatio: 1,
    };
  }
  if (solved && !areAllBridgeComponentsJoined(context, bounds.lower)) {
    return {
      status: "contradiction",
      rounds,
      crossingBlockCount: log.crossingBlockCount,
      bridges: bounds.lower,
      decidedEdgeRatio: 1,
      undecidedEdgeRatio: 0,
    };
  }
  const decidedCount = bounds.lower.filter(
    (value, edge) => value === bounds.upper[edge],
  ).length;
  return {
    status: solved ? "solved" : "stuck",
    rounds,
    crossingBlockCount: log.crossingBlockCount,
    bridges: bounds.lower,
    decidedEdgeRatio: edgeCount === 0 ? 1 : decidedCount / edgeCount,
    undecidedEdgeRatio:
      edgeCount === 0 ? 0 : (edgeCount - decidedCount) / edgeCount,
  };
}

export function countBridgesOpeningEdges(board: BridgesBoard): number {
  const context = createBridgesSolverContext(board);
  const bounds = createInitialBridgeBounds(context);
  const edges = new Set(
    [
      ...listEffectiveDeductions(deduceExactCounts(context, bounds), bounds),
      ...listEffectiveDeductions(deduceRequiredCounts(context, bounds), bounds),
    ].map(([edge]) => edge),
  );
  return edges.size;
}

export function countBridgesOpeningSaturatedIslands(
  board: BridgesBoard,
): number {
  const context = createBridgesSolverContext(board);
  const { upper } = createInitialBridgeBounds(context);
  return context.network.islandEdges.filter((edges, island) => {
    const clue = context.clues[island]!;
    return (
      clue >= OPENING_SATURATION_MINIMUM_CLUE && sumOver(edges, upper) === clue
    );
  }).length;
}

export function countBridgesCornerOpeningIslands(board: BridgesBoard): number {
  const context = createBridgesSolverContext(board);
  const { upper } = createInitialBridgeBounds(context);
  const last = board.width - 1;
  return context.network.islandEdges.filter((edges, island) => {
    const { row, column, clue } = board.islands[island]!;
    return (
      (row === 0 || row === last) &&
      (column === 0 || column === last) &&
      clue >= OPENING_SATURATION_MINIMUM_CLUE &&
      sumOver(edges, upper) === clue
    );
  }).length;
}

export function propagateBridgesCountReasoning(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
): boolean {
  return runTiers(context, bounds, "A2", null);
}

function traceWithSeparateClosingTiers(
  board: BridgesBoard,
  maximumTier: BridgesReasoningTier = "T",
): BridgesHumanSolveTrace {
  return traceHumanSolve(board, maximumTier, { closingTiersTogether: false });
}

export const _private = { failsAfterOneStep, traceWithSeparateClosingTiers };

export function describeBridgesSolveFlow(board: BridgesBoard): string {
  return traceBridgesHumanSolve(board, "D")
    .rounds.map(({ tier, edgeCount }) => `${tier}:${edgeCount}`)
    .join(",");
}

export function describeBridgesSolveFingerprint(board: BridgesBoard): string {
  const { edges } = getBridgesNetwork(board);
  const last = board.width - 1;
  function describeEdge(edge: number) {
    const from = board.islands[edges[edge]!.from]!;
    const to = board.islands[edges[edge]!.to]!;
    const [low, high] = [from.clue, to.clue].sort(
      (left, right) => left - right,
    );
    const alongBorder =
      (from.row === to.row && (from.row === 0 || from.row === last)) ||
      (from.column === to.column &&
        (from.column === 0 || from.column === last));
    return `${low}${high}${alongBorder ? "b" : ""}`;
  }
  return traceBridgesHumanSolve(board, "D")
    .rounds.map(
      ({ tier, edges: narrowed }) =>
        `${tier}:${narrowed.map(describeEdge).sort().join(".")}`,
    )
    .join(",");
}
