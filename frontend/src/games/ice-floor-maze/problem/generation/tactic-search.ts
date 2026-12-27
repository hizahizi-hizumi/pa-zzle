import {
  countUnusedStaticCells,
  createStaticBoardGraph,
  hasStaticTacticTag,
  listPassedStaticCells,
  measureStaticFloors,
  measureStaticReadingDepth,
  measureStaticTactics,
  type StaticTactics,
  type StaticTacticTag,
} from "@/games/ice-floor-maze/problem/generation/static-tactics";
import type { ProblemRandom } from "@/games/problem-seed";

export type TacticWeights = {
  stopper: number;
  passLure: number;
  passTrap: number;
  trapLure: number;
  silentTrap: number;
  reentry: number;
  wrap: number;
  funnel: number;
  falseLead: number;
  detour: number;
  fork: number;
  forced: number;
  near: number;
  optimalPaths: number;
  excessRock: number;
  read: number;
  readCap: number;
  unused: number;
  capPass: number;
  capTrap: number;
  capReentry: number;
  capFunnel: number;
  capDetour: number;
  capFalseLead: number;
  slide: number;
  slideCap: number;
  maximumShortSlideShare: number;
  maximumChoicelessStair: number;
  required: readonly StaticTacticTag[];
  forbidden: readonly StaticTacticTag[];
  constraint: number;
};

const defaultTacticWeights = {
  stopper: 0,
  passLure: 2,
  passTrap: 2,
  trapLure: 3,
  silentTrap: 0,
  reentry: 2,
  wrap: 1,
  funnel: 1.5,
  falseLead: 1.5,
  detour: 1.5,
  fork: 0.5,
  forced: 2,
  near: 1.5,
  optimalPaths: 2,
  excessRock: 0.3,
  read: 1.5,
  readCap: 3,
  unused: 0.3,
  capPass: 2,
  capTrap: 2,
  capReentry: 2,
  capFunnel: 4,
  capDetour: 2,
  capFalseLead: 10,
  slide: 0,
  slideCap: 4,
  maximumShortSlideShare: 1,
  maximumChoicelessStair: Number.POSITIVE_INFINITY,
  required: [],
  forbidden: [],
  constraint: 6,
} as const satisfies TacticWeights;

const MAXIMUM_UNPENALIZED_RELEVANT_ROCK_SHARE = 0.22;

type TacticWeightName = Exclude<
  keyof TacticWeights,
  | "required"
  | "forbidden"
  | `cap${string}`
  | "readCap"
  | "slideCap"
  | `maximum${string}`
>;

const weightByTag = {
  stopper: "stopper",
  "wrap-around": "wrap",
  "pass-lure": "passLure",
  reentry: "reentry",
  "trap-lure": "trapLure",
  "pass-trap": "passTrap",
  "silent-trap": "silentTrap",
  detour: "detour",
  "double-detour": "detour",
  "backward-funnel": "funnel",
  fork: "fork",
} as const satisfies Record<StaticTacticTag, TacticWeightName>;

const REQUIRED_FACTOR = 2;
const baseWeightOfZeroTag: Partial<Record<TacticWeightName, number>> = {
  stopper: 3,
  silentTrap: 4,
};
const FORBIDDEN_WEIGHT = -4;

export function createTacticWeights(
  required: readonly StaticTacticTag[],
  forbidden: readonly StaticTacticTag[],
  base: TacticWeights = defaultTacticWeights,
): TacticWeights {
  const weights: TacticWeights = { ...base, required, forbidden };
  for (const tag of required) {
    const name = weightByTag[tag];
    weights[name] = baseWeightOfZeroTag[name] ?? base[name] * REQUIRED_FACTOR;
  }
  for (const tag of forbidden) {
    weights[weightByTag[tag]] = FORBIDDEN_WEIGHT;
  }
  return weights;
}

function scoreTactics(
  tactics: StaticTactics,
  weights: TacticWeights,
  cellCount: number,
  unusedCellCount: number,
): number {
  const w = weights;
  const excess = Math.max(
    0,
    tactics.relevantRockCount -
      MAXIMUM_UNPENALIZED_RELEVANT_ROCK_SHARE * cellCount,
  );
  return (
    w.stopper * Number(hasStaticTacticTag(tactics, "stopper")) +
    w.passLure * Math.min(tactics.passLureCount, w.capPass) +
    w.passTrap * Math.min(tactics.passTrapCount, 1) +
    w.trapLure * Math.min(tactics.trapLureCount, w.capTrap) +
    w.silentTrap * Math.min(tactics.silentTrapLureCount, 1) +
    w.reentry * Math.min(tactics.reentryCount, w.capReentry) +
    w.wrap * Number(tactics.wraps) +
    w.funnel * Math.min(tactics.funnelDepth, w.capFunnel) +
    w.falseLead * Math.min(tactics.falseLeadCount, w.capFalseLead) +
    w.detour * Math.min(tactics.detourCount, w.capDetour) +
    w.fork * tactics.forkCount -
    w.forced * tactics.forcedMoveCount -
    w.near * tactics.nearStateCount -
    w.optimalPaths * Math.log2(Math.max(tactics.optimalPathCount, 1)) -
    w.excessRock * excess -
    w.unused * unusedCellCount +
    w.slide * Math.min(tactics.averageSlideLength, w.slideCap) -
    w.constraint *
      Math.max(
        0,
        tactics.shortSlideCount -
          Math.floor(w.maximumShortSlideShare * tactics.shortest + 1e-9),
      ) -
    w.constraint *
      Math.max(0, tactics.longestChoicelessStair - w.maximumChoicelessStair) -
    w.constraint *
      w.required.filter((tag) => !hasStaticTacticTag(tactics, tag)).length -
    w.constraint *
      w.forbidden.filter((tag) => hasStaticTacticTag(tactics, tag)).length
  );
}

export type TacticFloorRecipe = {
  minimum: number;
  maximum: number;
  minimumReadingDepth: number;
};

const FLOOR_SHORTFALL_FACTOR = 3;

function countFloorShortfalls(
  graph: ReturnType<typeof createStaticBoardGraph>,
  start: number,
  goal: number,
  floors: TacticFloorRecipe,
): number {
  const measured = measureStaticFloors(
    graph,
    start,
    goal,
    floors.minimumReadingDepth - 1,
  );
  if (measured.floorCount === 0) {
    return floors.minimum;
  }
  const splitShortfall =
    measured.floorStopCount === 0
      ? 0
      : Math.max(0, floors.minimumReadingDepth - measured.splitReadingDepth);
  return (
    Math.max(0, 1 - measured.usedFloorCount) +
    Math.max(0, 1 - measured.decoyFloorCount) +
    measured.irrelevantFloorCount +
    measured.repeatCount +
    measured.tapCount +
    splitShortfall
  );
}

const MAXIMUM_GOAL_CANDIDATES = 8;

export type TacticEvaluation = {
  score: number;
  goal: number;
  shortest: number;
};

function evaluateTacticBoard(
  width: number,
  height: number,
  stopper: Uint8Array,
  start: number,
  shortestRange: { minimum: number; maximum: number },
  weights: TacticWeights,
  floor: Uint8Array | null = null,
  floors: TacticFloorRecipe | null = null,
): TacticEvaluation {
  const graph = createStaticBoardGraph(
    width,
    height,
    stopper,
    start,
    null,
    floor,
  );
  const inRange = [...graph.order]
    .filter((cell) => {
      const distance = graph.distances[cell]!;
      return (
        floor?.[cell] !== 1 &&
        shortestRange.minimum <= distance &&
        distance <= shortestRange.maximum
      );
    })
    .sort(
      (left, right) =>
        graph.distances[right]! - graph.distances[left]! || left - right,
    )
    .slice(0, MAXIMUM_GOAL_CANDIDATES);
  if (inRange.length === 0) {
    let longest = 0;
    for (const cell of graph.order) {
      longest = Math.max(longest, graph.distances[cell]!);
    }
    return { score: longest - 100, goal: start, shortest: 0 };
  }
  const unusedCellCount =
    weights.unused === 0 ? 0 : countUnusedStaticCells(graph);
  const scored = inRange
    .map((goal) => ({
      score: scoreTactics(
        measureStaticTactics(graph, start, goal),
        weights,
        width * height,
        unusedCellCount,
      ),
      goal,
    }))
    .sort((left, right) => right.score - left.score);
  const readBonus = weights.read * (weights.readCap + 1);
  let best: TacticEvaluation | null = null;
  for (const candidate of scored) {
    let { score } = candidate;
    // 重い読み深さの評価を加えても最高点を超えない候補は省く。
    if (best && score + readBonus <= best.score) {
      break;
    }
    if (floors) {
      score -=
        FLOOR_SHORTFALL_FACTOR *
        weights.constraint *
        countFloorShortfalls(graph, start, candidate.goal, floors);
    }
    if (weights.read !== 0) {
      score +=
        weights.read *
        measureStaticReadingDepth(
          graph,
          start,
          candidate.goal,
          weights.readCap,
        );
    }
    if (!best || score > best.score) {
      best = {
        score,
        goal: candidate.goal,
        shortest: graph.distances[candidate.goal]!,
      };
    }
  }
  return best!;
}

/** 研究用 v1 の山登りの岩の密度。 */
const INITIAL_ROCK_DENSITY = 0.2;
const MINIMUM_ROCK_DENSITY = 0.08;

export type TacticRecipe = {
  width: number;
  height: number;
  shortest: { minimum: number; maximum: number };
  weights: TacticWeights;
  iterations: number;
  maximumRockDensity: number;
  floors?: TacticFloorRecipe | null;
};

/** 床の近傍（床の追加・削除・移動）を選ぶ割合。研究用の床の比べ直し（PoC §10.1）と同じ。 */
const FLOOR_MOVE_SHARE = 0.2;

export type TacticSearchResult = {
  score: number;
  stopper: Uint8Array;
  floor: Uint8Array;
  start: number;
  goal: number;
  shortest: number;
};

export function searchTacticProblem(
  recipe: TacticRecipe,
  random: ProblemRandom,
): TacticSearchResult | null {
  const { width, height } = recipe;
  const cellCount = width * height;
  const minimumRocks = Math.floor(MINIMUM_ROCK_DENSITY * cellCount);
  const maximumRocks = Math.floor(recipe.maximumRockDensity * cellCount);
  function randomIndex(length: number): number {
    return Math.floor(random() * length);
  }
  function listIce(rock: Uint8Array): number[] {
    const ice: number[] = [];
    rock.forEach((value, cell) => {
      if (value === 0) {
        ice.push(cell);
      }
    });
    return ice;
  }
  function countRocks(rock: Uint8Array): number {
    return rock.reduce((sum, value) => sum + value, 0);
  }

  const floors = recipe.floors ?? null;
  let best: TacticSearchResult | null = null;
  function evaluate(
    rock: Uint8Array,
    floor: Uint8Array,
    start: number,
  ): number {
    const evaluation = evaluateTacticBoard(
      width,
      height,
      rock,
      start,
      recipe.shortest,
      recipe.weights,
      floors ? floor : null,
      floors,
    );
    if (!best || evaluation.score > best.score) {
      best = {
        score: evaluation.score,
        stopper: rock,
        floor,
        start,
        goal: evaluation.goal,
        shortest: evaluation.shortest,
      };
    }
    return evaluation.score;
  }

  let rock: Uint8Array = Uint8Array.from({ length: cellCount }, () =>
    random() < INITIAL_ROCK_DENSITY ? 1 : 0,
  );
  let rocks = countRocks(rock);
  while (rocks < minimumRocks || rocks > maximumRocks) {
    const cell = randomIndex(cellCount);
    if (rocks < minimumRocks && rock[cell] === 0) {
      rock[cell] = 1;
      rocks += 1;
    } else if (rocks > maximumRocks && rock[cell] === 1) {
      rock[cell] = 0;
      rocks -= 1;
    }
  }
  const initialIce = listIce(rock);
  let start = initialIce[randomIndex(initialIce.length)]!;
  let floor: Uint8Array = new Uint8Array(cellCount);
  if (floors) {
    const candidates = initialIce.filter((cell) => cell !== start);
    for (let placed = 0; placed < floors.maximum && candidates.length > 0; ) {
      const [cell] = candidates.splice(randomIndex(candidates.length), 1);
      floor[cell!] = 1;
      placed += 1;
    }
  }
  let score = evaluate(rock, floor, start);

  function mutateFloor(range: TacticFloorRecipe): Uint8Array {
    const next = floor.slice();
    const placed = listIce(rock).filter((cell) => next[cell] === 1);
    // 床を置いて止まり方が変わる位置だけを候補にする。
    const free = listPassedStaticCells(
      createStaticBoardGraph(width, height, rock, start, null, floor),
    ).filter((cell) => next[cell] === 0);
    const roll = random();
    if (roll < 1 / 3 && placed.length < range.maximum && free.length > 0) {
      next[free[randomIndex(free.length)]!] = 1;
    } else if (
      roll < 2 / 3 &&
      placed.length > range.minimum &&
      placed.length > 0
    ) {
      next[placed[randomIndex(placed.length)]!] = 0;
    } else if (placed.length > 0 && free.length > 0) {
      next[placed[randomIndex(placed.length)]!] = 0;
      next[free[randomIndex(free.length)]!] = 1;
    }
    return next;
  }

  function mutate(): [Uint8Array, Uint8Array, number] {
    if (floors && random() < FLOOR_MOVE_SHARE) {
      return [rock, mutateFloor(floors), start];
    }
    const next = rock.slice();
    const roll = random();
    if (roll < 0.1) {
      const ice = listIce(next).filter((cell) => floor[cell] === 0);
      return [next, floor, ice[randomIndex(ice.length)]!];
    }
    const count = countRocks(next);
    const cell = randomIndex(cellCount);
    if (cell === start || floor[cell] === 1) {
      return [next, floor, start];
    }
    const toggles = roll < 0.55;
    if (
      toggles &&
      (next[cell] === 1 ? minimumRocks < count : count < maximumRocks)
    ) {
      next[cell] = next[cell] === 1 ? 0 : 1;
      return [next, floor, start];
    }
    if (next[cell] === 1) {
      const target = randomIndex(cellCount);
      if (next[target] === 0 && target !== start && floor[target] === 0) {
        next[cell] = 0;
        next[target] = 1;
      }
    } else {
      const source = randomIndex(cellCount);
      if (next[source] === 1) {
        next[source] = 0;
        next[cell] = 1;
      }
    }
    return [next, floor, start];
  }

  for (let step = 1; step < recipe.iterations; step += 1) {
    const [candidate, candidateFloor, candidateStart] = mutate();
    const value = evaluate(candidate, candidateFloor, candidateStart);
    if (value >= score) {
      rock = candidate;
      floor = candidateFloor;
      start = candidateStart;
      score = value;
    }
  }
  const found = best as TacticSearchResult | null;
  return found && found.shortest > 0 ? found : null;
}

export const _private = {
  defaultTacticWeights,
  evaluateTacticBoard,
  scoreTactics,
};
