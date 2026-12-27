import {
  classifyLooksReading,
  countRoles,
  createElementContext,
  hasStaticShortcut,
  type LooksReading,
  measureElementMetrics,
  type SolutionTexture,
} from "@/games/ice-floor-maze/problem/generation/element-features";
import {
  STATE_READING_DEPTH_CAP,
  scoreElementHardnessWithReading,
} from "@/games/ice-floor-maze/problem/generation/element-objective";
import { measureStateReadingDepth } from "@/games/ice-floor-maze/problem/generation/reading-model";
import {
  CELL_BLOCK,
  CELL_BRITTLE,
  CELL_FLOOR,
  CELL_OUTSIDE,
  CELL_SNOW,
  CELL_THIN,
  type GenerationBoard,
  toGenerationBoard,
  withGoal,
} from "@/games/ice-floor-maze/problem/generation/state-space";
import {
  countNearPaths,
  createStaticBoardGraph,
  createStaticFloor,
  createStaticStopper,
  listStaticTacticTags,
  MAXIMUM_READING_DEPTH,
  measureStaticFloors,
  measureStaticReadingDepth,
  measureStaticTactics,
  type StaticFloorFeatures,
  type StaticTacticTag,
} from "@/games/ice-floor-maze/problem/generation/static-tactics";
import type {
  IceFloorMazeBoardShape,
  IceFloorMazeProblem,
} from "@/games/ice-floor-maze/problem/problem";

export type IceFloorMazeElementComposition =
  | "none"
  | "brittle-rock"
  | "thin-ice"
  | "mixed"
  | "snow"
  | "snow-thin-ice"
  | "sliding-block"
  | "sliding-block-thin-ice"
  | "other";

export type IceFloorMazeTacticTag = StaticTacticTag;

export type IceFloorMazeFloorFeatures = Omit<
  StaticFloorFeatures,
  "splitReadingDepth"
> & { splitReadingDepth: number | null };

export type IceFloorMazeTacticFeatures = {
  optimalMoveCount: number;
  optimalSolutionCount: number;
  forcedMoveCount: number;
  reachableStopCount: number;
  deadStopCount: number;
  tags: readonly IceFloorMazeTacticTag[];
  readingDepth: number | null;
  nearPathCount: number;
  passLureCount: number;
  trapLureCount: number;
  silentTrapLureCount: number;
  reentryCount: number;
  detourCount: number;
  funnelDepth: number;
  forkCount: number;
  shortSlideCount: number;
  averageSlideLength: number;
  longestChoicelessStair: number;
  floors: IceFloorMazeFloorFeatures;
};

export type IceFloorMazeElementFeatures = {
  optimalMoveCount: number;
  optimalSolutionCount: number;
  forcedMoveCount: number;
  reachableStateCount: number;
  deadStateCount: number;
  elementCount: number;
  brittleRockCount: number;
  thinIceCount: number;
  snowCount: number;
  slidingBlockCount: number;
  usedElementCount: number;
  decoyCount: number;
  weakDecoyCount: number;
  irrelevantElementCount: number;
  useCount: number;
  orderDependencyCount: number;
  orderChain: number;
  orderTrapCount: number;
  lureCount: number;
  solutionRepeatCount: number;
  nearRepeatCount: number;
  elementChainCount: number;
  looksReading: LooksReading;
  staticShortcut: boolean;
  looksShortest: number | null;
  looksPassingMoveCount: number | null;
  lingeringDecoyCount: number;
  rockShare: number;
  texture: SolutionTexture;
  selfMadeDependence: number;
  stateReadingDepth: number | null;
  hardness: number;
  floorCount: number;
};

export type IceFloorMazeDifficultyAnalysis =
  | {
      status: "analyzed";
      shape: IceFloorMazeBoardShape;
      composition: "none";
      features: IceFloorMazeTacticFeatures;
    }
  | {
      status: "analyzed";
      shape: IceFloorMazeBoardShape;
      composition: Exclude<IceFloorMazeElementComposition, "none">;
      features: IceFloorMazeElementFeatures;
    }
  | {
      status: "unsupported";
      reason: "state-limit-exceeded";
      shape: IceFloorMazeBoardShape;
    }
  | {
      status: "invalid";
      reason: "goal-unreachable";
      shape: IceFloorMazeBoardShape;
    };

function analyzeTactics(
  board: GenerationBoard,
  start: number,
  goal: number,
): IceFloorMazeTacticFeatures | null {
  const outside = board.cells.map((code) => (code === CELL_OUTSIDE ? 1 : 0));
  const graph = createStaticBoardGraph(
    board.width,
    board.height,
    createStaticStopper(board),
    start,
    outside,
    createStaticFloor(board),
  );
  if (graph.distances[goal]! <= 0) {
    return null;
  }
  const tactics = measureStaticTactics(graph, start, goal);
  const readingDepth = measureStaticReadingDepth(
    graph,
    start,
    goal,
    MAXIMUM_READING_DEPTH,
  );
  const floors = measureStaticFloors(graph, start, goal, MAXIMUM_READING_DEPTH);
  const splitReadingDepth =
    floors.floorStopCount === 0 ? readingDepth : floors.splitReadingDepth;
  return {
    optimalMoveCount: tactics.shortest,
    optimalSolutionCount: tactics.optimalPathCount,
    forcedMoveCount: tactics.forcedMoveCount,
    reachableStopCount: graph.order.length,
    deadStopCount: tactics.deadStateCount,
    tags: listStaticTacticTags(tactics),
    readingDepth: readingDepth > MAXIMUM_READING_DEPTH ? null : readingDepth,
    nearPathCount: countNearPaths(graph, start, goal),
    passLureCount: tactics.passLureCount,
    trapLureCount: tactics.trapLureCount,
    silentTrapLureCount: tactics.silentTrapLureCount,
    reentryCount: tactics.reentryCount,
    detourCount: tactics.detourCount,
    funnelDepth: tactics.funnelDepth,
    forkCount: tactics.forkCount,
    shortSlideCount: tactics.shortSlideCount,
    averageSlideLength: tactics.averageSlideLength,
    longestChoicelessStair: tactics.longestChoicelessStair,
    floors: {
      ...floors,
      splitReadingDepth:
        splitReadingDepth > MAXIMUM_READING_DEPTH ? null : splitReadingDepth,
    },
  };
}

function analyzeElements(
  board: GenerationBoard,
  start: number,
  goal: number,
): IceFloorMazeElementFeatures | "state-limit-exceeded" | null {
  const context = createElementContext(board, start);
  if (!context.free) {
    return "state-limit-exceeded";
  }
  const space = withGoal(context.free, goal);
  const metrics = measureElementMetrics(context, goal, space);
  if (!metrics || metrics.shortest === 0) {
    return null;
  }
  const readingDepth = measureStateReadingDepth(space, STATE_READING_DEPTH_CAP);
  return {
    optimalMoveCount: metrics.shortest,
    optimalSolutionCount: metrics.solutionCount,
    forcedMoveCount: metrics.forcedMoveCount,
    reachableStateCount: metrics.stateCount,
    deadStateCount: metrics.deadStateCount,
    elementCount: metrics.elementCount,
    brittleRockCount: metrics.brittleCount,
    thinIceCount: metrics.thinCount,
    snowCount: metrics.snowCount,
    slidingBlockCount: metrics.blockCount,
    usedElementCount: countRoles(metrics, "used"),
    decoyCount: countRoles(metrics, "decoy"),
    weakDecoyCount: countRoles(metrics, "weak-decoy"),
    irrelevantElementCount: countRoles(metrics, "irrelevant"),
    useCount: metrics.useCount,
    orderDependencyCount: metrics.precedenceCount,
    orderChain: metrics.orderChain,
    orderTrapCount: metrics.orderTrapCount,
    lureCount: metrics.lureCount,
    solutionRepeatCount: metrics.solutionRepeatCount,
    nearRepeatCount: metrics.nearRepeatCount,
    elementChainCount: metrics.elementChainCount,
    looksReading: classifyLooksReading(metrics),
    staticShortcut: hasStaticShortcut(metrics),
    looksShortest: metrics.looks.shortest,
    looksPassingMoveCount: metrics.looks.passingMoveCount,
    lingeringDecoyCount: metrics.lingeringDecoyCount,
    rockShare: metrics.rockShare,
    texture: metrics.texture,
    selfMadeDependence: metrics.selfMadeDependence,
    stateReadingDepth:
      readingDepth > STATE_READING_DEPTH_CAP ? null : readingDepth,
    hardness: scoreElementHardnessWithReading(metrics, readingDepth),
    floorCount: board.cells.filter((code) => code === CELL_FLOOR).length,
  };
}

const compositionByTiles = new Map<string, IceFloorMazeElementComposition>([
  ["", "none"],
  [String([CELL_BRITTLE]), "brittle-rock"],
  [String([CELL_THIN]), "thin-ice"],
  [String([CELL_BRITTLE, CELL_THIN]), "mixed"],
  [String([CELL_THIN, CELL_SNOW]), "snow-thin-ice"],
  [String([CELL_SNOW]), "snow"],
  [String([CELL_THIN, CELL_BLOCK]), "sliding-block-thin-ice"],
  [String([CELL_BLOCK]), "sliding-block"],
]);

function findComposition(
  board: GenerationBoard,
): IceFloorMazeElementComposition {
  const tiles = [CELL_BRITTLE, CELL_THIN, CELL_SNOW, CELL_BLOCK].filter(
    (code) => board.cells.includes(code),
  );
  return compositionByTiles.get(String(tiles)) ?? "other";
}

export function analyzeIceFloorMazeDifficulty(
  problem: IceFloorMazeProblem,
): IceFloorMazeDifficultyAnalysis {
  const { start, goal } = problem;
  const board = toGenerationBoard(problem.board);
  const shape = { width: board.width, height: board.height };
  const composition = findComposition(board);
  if (composition === "none") {
    const features = analyzeTactics(board, start, goal);
    return features
      ? { status: "analyzed", shape, composition, features }
      : { status: "invalid", reason: "goal-unreachable", shape };
  }
  const features = analyzeElements(board, start, goal);
  if (features === "state-limit-exceeded") {
    return { status: "unsupported", reason: features, shape };
  }
  return features
    ? { status: "analyzed", shape, composition, features }
    : { status: "invalid", reason: "goal-unreachable", shape };
}
