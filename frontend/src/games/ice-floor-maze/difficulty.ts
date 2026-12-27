import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NumericRange,
} from "@/games/difficulty";
import type {
  IceFloorMazeDifficultyAnalysis,
  IceFloorMazeElementComposition,
  IceFloorMazeElementFeatures,
  IceFloorMazeTacticFeatures,
  IceFloorMazeTacticTag,
} from "@/games/ice-floor-maze/problem/difficulty-analysis";
import {
  type IceFloorMazeBoardShape,
  isIceFloorMazeBoardShape,
} from "@/games/ice-floor-maze/problem/problem";

export type IceFloorMazeDifficulty = DifficultyLevel;

export type IceFloorMazeTacticPattern = {
  optimalMoveCount: NumericRange;
  required: readonly IceFloorMazeTacticTag[];
  forbidden: readonly IceFloorMazeTacticTag[];
  readingDepth: NumericRange;
  nearPathCount: NumericRange;
  floorCount: NumericRange;
};

export type IceFloorMazeLevelComposition = Exclude<
  IceFloorMazeElementComposition,
  "none" | "other"
>;

export type IceFloorMazeElementPattern = {
  composition: IceFloorMazeLevelComposition;
  optimalMoveCount: NumericRange;
  elementCount: NumericRange;
  usedElementCount: NumericRange;
  lingeringDecoyCount: NumericRange;
  selfMadeDependence: NumericRange;
  distantStopCount: NumericRange;
  floorCount: NumericRange;
};

export type IceFloorMazeLevelCriteria =
  | {
      kind: "tactics";
      largestBoardShape: IceFloorMazeBoardShape;
      patterns: readonly IceFloorMazeTacticPattern[];
    }
  | {
      kind: "elements";
      largestBoardShape: IceFloorMazeBoardShape;
      patterns: readonly IceFloorMazeElementPattern[];
    };

const unbounded = Number.POSITIVE_INFINITY;
const anyCount = { minimum: 0, maximum: unbounded } as const;
const noFloors = { minimum: 0, maximum: 0 } as const;

const tacticFloorCount = { minimum: 0, maximum: 4 } as const;

const introductionPattern = {
  optimalMoveCount: { minimum: 9, maximum: 14 },
  elementCount: { minimum: 2, maximum: 3 },
  usedElementCount: { minimum: 0, maximum: 2 },
  lingeringDecoyCount: { minimum: 0, maximum: 0 },
  selfMadeDependence: { minimum: 0, maximum: 3 },
  distantStopCount: anyCount,
  floorCount: noFloors,
} as const;

const dependencePattern = {
  optimalMoveCount: { minimum: 12, maximum: 19 },
  elementCount: { minimum: 4, maximum: 6 },
  usedElementCount: anyCount,
  lingeringDecoyCount: anyCount,
  selfMadeDependence: { minimum: 3.5, maximum: 5.5 },
  distantStopCount: anyCount,
  floorCount: noFloors,
} as const;

const deepDependencePattern = {
  optimalMoveCount: { minimum: 14, maximum: 22 },
  elementCount: { minimum: 7, maximum: 8 },
  usedElementCount: anyCount,
  lingeringDecoyCount: anyCount,
  selfMadeDependence: { minimum: 6, maximum: 14 },
  distantStopCount: { minimum: 2, maximum: unbounded },
  floorCount: noFloors,
} as const;

function withElementCount<T extends object>(
  pattern: T,
  minimum: number,
  maximum: number,
): T & { elementCount: NumericRange } {
  return { ...pattern, elementCount: { minimum, maximum } };
}

export const iceFloorMazeLevelCriteria = {
  "1": {
    kind: "tactics",
    largestBoardShape: { width: 8, height: 8 },
    patterns: [
      {
        optimalMoveCount: { minimum: 7, maximum: 10 },
        required: ["stopper"],
        forbidden: ["wrap-around", "pass-lure", "trap-lure", "backward-funnel"],
        readingDepth: { minimum: 1, maximum: 2 },
        nearPathCount: { minimum: 0, maximum: unbounded },
        floorCount: tacticFloorCount,
      },
    ],
  },
  "2": {
    kind: "tactics",
    largestBoardShape: { width: 10, height: 10 },
    patterns: [
      {
        optimalMoveCount: { minimum: 10, maximum: 13 },
        required: ["stopper", "wrap-around"],
        forbidden: ["trap-lure"],
        readingDepth: { minimum: 2, maximum: unbounded },
        nearPathCount: { minimum: 0, maximum: 30 },
        floorCount: tacticFloorCount,
      },
      {
        optimalMoveCount: { minimum: 12, maximum: 16 },
        required: ["pass-lure", "reentry", "detour"],
        forbidden: ["trap-lure"],
        readingDepth: { minimum: 3, maximum: unbounded },
        nearPathCount: { minimum: 0, maximum: 40 },
        floorCount: tacticFloorCount,
      },
    ],
  },
  "3": {
    kind: "elements",
    largestBoardShape: { width: 10, height: 10 },
    patterns: [
      { composition: "brittle-rock", ...introductionPattern },
      { composition: "thin-ice", ...introductionPattern },
      { composition: "snow", ...introductionPattern },
      {
        composition: "sliding-block",
        ...withElementCount(introductionPattern, 2, 2),
      },
    ],
  },
  "4": {
    kind: "elements",
    largestBoardShape: { width: 10, height: 10 },
    patterns: [
      { composition: "thin-ice", ...dependencePattern },
      { composition: "mixed", ...dependencePattern },
      { composition: "snow", ...withElementCount(dependencePattern, 4, 5) },
      { composition: "snow-thin-ice", ...dependencePattern },
      {
        composition: "sliding-block",
        ...withElementCount(dependencePattern, 3, 3),
      },
      { composition: "sliding-block-thin-ice", ...dependencePattern },
    ],
  },
  "5": {
    kind: "elements",
    largestBoardShape: { width: 10, height: 12 },
    patterns: [
      { composition: "thin-ice", ...deepDependencePattern },
      { composition: "mixed", ...deepDependencePattern },
      {
        composition: "snow",
        ...withElementCount(deepDependencePattern, 6, 7),
      },
      { composition: "snow-thin-ice", ...deepDependencePattern },
      {
        composition: "sliding-block",
        ...withElementCount(deepDependencePattern, 4, 5),
      },
      { composition: "sliding-block-thin-ice", ...deepDependencePattern },
    ],
  },
} as const satisfies Record<IceFloorMazeDifficulty, IceFloorMazeLevelCriteria>;

export const iceFloorMazeCommonConditions = {
  forcedShare: 0.25,
  maximumShortSlideShare: 0.25,
  maximumChoicelessStair: 2,
  minimumUses: 2,
  decoyShare: 0.2,
  minimumEachInMixed: 2,
  maximumQuickReturns: 2,
  minimumVariedUses: 1,
  maximumIdleRun: 4,
} as const;

export type IceFloorMazeUnmetCondition =
  | "multiple-solutions"
  | "forced"
  | "unreadable"
  | "irrelevant-floor"
  | "floor-landmark"
  | "repeated-direction"
  | "element-chain"
  | "irrelevant-element"
  | "few-decoys"
  | "few-uses"
  | "static-shortcut"
  | "element-mix"
  | "short-slides"
  | "choiceless-stair"
  | "repeated-tactic"
  | "idle-run";

export type IceFloorMazeDifficultyAssessment = DifficultyAssessment<{
  classified: { composition: IceFloorMazeElementComposition };
  outOfRange:
    | {
        reason: "unmet-conditions";
        unmetConditions: readonly IceFloorMazeUnmetCondition[];
      }
    | {
        reason: "unlisted-combination";
        composition: IceFloorMazeElementComposition;
        optimalMoveCount: number;
        shape: IceFloorMazeBoardShape;
      };
  unsupported: { reason: "state-limit-exceeded" };
  invalid: { reason: "goal-unreachable" };
}>;

function countNeededDecoys(elementCount: number): number {
  return Math.max(
    1,
    Math.ceil(iceFloorMazeCommonConditions.decoyShare * elementCount - 1e-9),
  );
}

function hasManyForcedMoves(features: {
  forcedMoveCount: number;
  optimalMoveCount: number;
}): boolean {
  return (
    features.forcedMoveCount >
    iceFloorMazeCommonConditions.forcedShare * features.optimalMoveCount
  );
}

function hasManyShortSlides(
  shortSlideCount: number,
  optimalMoveCount: number,
): boolean {
  return (
    shortSlideCount >
    Math.floor(
      iceFloorMazeCommonConditions.maximumShortSlideShare * optimalMoveCount +
        1e-9,
    )
  );
}

function hasLongChoicelessStair(longestChoicelessStair: number): boolean {
  return (
    longestChoicelessStair > iceFloorMazeCommonConditions.maximumChoicelessStair
  );
}

export function listIceFloorMazeTacticUnmetConditions(
  features: IceFloorMazeTacticFeatures,
): IceFloorMazeUnmetCondition[] {
  const checks = [
    ["multiple-solutions", features.optimalSolutionCount > 1],
    ["forced", hasManyForcedMoves(features)],
    ["unreadable", features.readingDepth === null],
    [
      "repeated-direction",
      features.floors.repeatCount > 0 || features.floors.tapCount > 0,
    ],
    ["irrelevant-floor", features.floors.irrelevantFloorCount > 0],
    [
      "floor-landmark",
      features.floors.floorCount > 0 &&
        (features.floors.usedFloorCount === 0 ||
          features.floors.decoyFloorCount === 0),
    ],
    [
      "short-slides",
      hasManyShortSlides(features.shortSlideCount, features.optimalMoveCount),
    ],
    [
      "choiceless-stair",
      hasLongChoicelessStair(features.longestChoicelessStair),
    ],
  ] as const satisfies readonly (readonly [
    IceFloorMazeUnmetCondition,
    boolean,
  ])[];
  return checks.flatMap(([condition, unmet]) => (unmet ? [condition] : []));
}

const elementCountsByComposition = {
  "brittle-rock": (features) => [features.brittleRockCount],
  "thin-ice": (features) => [features.thinIceCount],
  mixed: (features) => [features.brittleRockCount, features.thinIceCount],
  snow: (features) => [features.snowCount],
  "snow-thin-ice": (features) => [features.snowCount, features.thinIceCount],
  "sliding-block": (features) => [features.slidingBlockCount],
  "sliding-block-thin-ice": (features) => [
    features.slidingBlockCount,
    features.thinIceCount,
  ],
  other: () => [],
} as const satisfies Record<
  Exclude<IceFloorMazeElementComposition, "none">,
  (features: IceFloorMazeElementFeatures) => readonly number[]
>;

function countScarceElements(
  composition: Exclude<IceFloorMazeElementComposition, "none">,
  features: IceFloorMazeElementFeatures,
): number {
  const counts = elementCountsByComposition[composition](features);
  return counts.length > 1 ? Math.min(...counts) : Number.POSITIVE_INFINITY;
}

export function listIceFloorMazeElementUnmetConditions(
  composition: Exclude<IceFloorMazeElementComposition, "none">,
  features: IceFloorMazeElementFeatures,
): IceFloorMazeUnmetCondition[] {
  const conditions = iceFloorMazeCommonConditions;
  const { texture } = features;
  const checks = [
    ["multiple-solutions", features.optimalSolutionCount > 1],
    ["forced", hasManyForcedMoves(features)],
    [
      "repeated-direction",
      features.solutionRepeatCount > 0 || features.nearRepeatCount > 0,
    ],
    ["element-chain", features.elementChainCount > 0],
    ["irrelevant-element", features.irrelevantElementCount > 0],
    [
      "few-decoys",
      features.decoyCount < countNeededDecoys(features.elementCount),
    ],
    ["few-uses", features.useCount < conditions.minimumUses],
    ["static-shortcut", features.staticShortcut],
    [
      "element-mix",
      countScarceElements(composition, features) <
        conditions.minimumEachInMixed,
    ],
    [
      "short-slides",
      hasManyShortSlides(texture.shortSlideCount, features.optimalMoveCount),
    ],
    [
      "choiceless-stair",
      hasLongChoicelessStair(texture.longestChoicelessStair),
    ],
    [
      "repeated-tactic",
      texture.quickReturnCount > conditions.maximumQuickReturns ||
        texture.variedUseCount < conditions.minimumVariedUses,
    ],
    ["idle-run", texture.longestIdleRun > conditions.maximumIdleRun],
  ] as const satisfies readonly (readonly [
    IceFloorMazeUnmetCondition,
    boolean,
  ])[];
  return checks.flatMap(([condition, unmet]) => (unmet ? [condition] : []));
}

export function isIceFloorMazeBoardShapeOfDifficulty(
  shape: IceFloorMazeBoardShape,
  difficulty: IceFloorMazeDifficulty,
): boolean {
  const largest = iceFloorMazeLevelCriteria[difficulty].largestBoardShape;
  return (
    isIceFloorMazeBoardShape(shape) &&
    shape.width <= largest.width &&
    shape.height <= largest.height
  );
}

function matchesTacticPattern(
  features: IceFloorMazeTacticFeatures,
  pattern: IceFloorMazeTacticPattern,
): boolean {
  return (
    isInNumericRange(features.optimalMoveCount, pattern.optimalMoveCount) &&
    pattern.required.every((tag) => features.tags.includes(tag)) &&
    !pattern.forbidden.some((tag) => features.tags.includes(tag)) &&
    isInNumericRange(
      features.readingDepth ?? unbounded,
      pattern.readingDepth,
    ) &&
    (features.floors.splitReadingDepth ?? unbounded) >=
      pattern.readingDepth.minimum &&
    isInNumericRange(features.nearPathCount, pattern.nearPathCount) &&
    isInNumericRange(features.floors.floorCount, pattern.floorCount)
  );
}

function matchesElementPattern(
  composition: IceFloorMazeElementComposition,
  features: IceFloorMazeElementFeatures,
  pattern: IceFloorMazeElementPattern,
): boolean {
  return (
    composition === pattern.composition &&
    isInNumericRange(features.optimalMoveCount, pattern.optimalMoveCount) &&
    isInNumericRange(features.elementCount, pattern.elementCount) &&
    isInNumericRange(features.usedElementCount, pattern.usedElementCount) &&
    isInNumericRange(
      features.lingeringDecoyCount,
      pattern.lingeringDecoyCount,
    ) &&
    isInNumericRange(features.selfMadeDependence, pattern.selfMadeDependence) &&
    isInNumericRange(
      features.texture.distantStopCount,
      pattern.distantStopCount,
    ) &&
    isInNumericRange(features.floorCount, pattern.floorCount)
  );
}

function matchesLevel(
  analysis: Extract<IceFloorMazeDifficultyAnalysis, { status: "analyzed" }>,
  difficulty: IceFloorMazeDifficulty,
): boolean {
  const criteria: IceFloorMazeLevelCriteria =
    iceFloorMazeLevelCriteria[difficulty];
  if (!isIceFloorMazeBoardShapeOfDifficulty(analysis.shape, difficulty)) {
    return false;
  }
  if (analysis.composition === "none") {
    return (
      criteria.kind === "tactics" &&
      criteria.patterns.some((pattern) =>
        matchesTacticPattern(analysis.features, pattern),
      )
    );
  }
  return (
    criteria.kind === "elements" &&
    criteria.patterns.some((pattern) =>
      matchesElementPattern(analysis.composition, analysis.features, pattern),
    )
  );
}

export function assessIceFloorMazeDifficulty(
  analysis: IceFloorMazeDifficultyAnalysis,
): IceFloorMazeDifficultyAssessment {
  if (analysis.status === "invalid") {
    return { status: "invalid", reason: analysis.reason };
  }
  if (analysis.status === "unsupported") {
    return { status: "unsupported", reason: analysis.reason };
  }

  const unmetConditions =
    analysis.composition === "none"
      ? listIceFloorMazeTacticUnmetConditions(analysis.features)
      : listIceFloorMazeElementUnmetConditions(
          analysis.composition,
          analysis.features,
        );
  if (unmetConditions.length > 0) {
    return {
      status: "out-of-range",
      reason: "unmet-conditions",
      unmetConditions,
    };
  }

  const { composition, shape } = analysis;
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesLevel(analysis, id),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty, composition }
    : {
        status: "out-of-range",
        reason: "unlisted-combination",
        composition,
        optimalMoveCount: analysis.features.optimalMoveCount,
        shape,
      };
}
