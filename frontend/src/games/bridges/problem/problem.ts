import { isNonEmptyString, isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  assertBridgesBoard,
  type BridgesBoard,
} from "@/games/bridges/puzzle/board";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

export type BridgesProblem = BridgesBoard;

export const bridgesBoardSizes = [6, 7, 8, 9, 10] as const;

export type BridgesBoardSize = (typeof bridgesBoardSizes)[number];

/** 導入調査の橋をかけろ難易度.mdでは、7×7以上で密度0.3の目標島数への到達率が1%未満だったため、候補に含めない。 */
export const bridgesIslandDensities = [
  0.2, 0.21, 0.22, 0.23, 0.24, 0.25, 0.26, 0.27, 0.28,
] as const;

export type BridgesIslandDensity = (typeof bridgesIslandDensities)[number];

export const bridgesDoubleBridgeRates = [0.5, 0.65] as const;

export type BridgesDoubleBridgeRate = (typeof bridgesDoubleBridgeRates)[number];

export const bridgesExtraBridgeRates = [0.25, 0.45] as const;

export type BridgesExtraBridgeRate = (typeof bridgesExtraBridgeRates)[number];

export const bridgesSplitRates = [0.2, 0.45] as const;

export type BridgesSplitRate = (typeof bridgesSplitRates)[number];

export const bridgesRefinementSteps = [0, 150, 500, 1500, 2000] as const;

export type BridgesRefinementSteps = (typeof bridgesRefinementSteps)[number];

export const bridgesLayoutSymmetries = ["none", "point"] as const;

export type BridgesLayoutSymmetry = (typeof bridgesLayoutSymmetries)[number];

export const bridgesRefinementGoals = [
  "entry",
  "count",
  "closure",
  "lookahead",
  "spots",
] as const;

export type BridgesRefinementGoal = (typeof bridgesRefinementGoals)[number];

export const BRIDGES_GENERATOR_VERSION = "8";

export type BridgesGenerationConditions = {
  size: BridgesBoardSize;
  islandDensity: BridgesIslandDensity;
  doubleBridgeRate: BridgesDoubleBridgeRate;
  extraBridgeRate: BridgesExtraBridgeRate;
  splitRate: BridgesSplitRate;
  refinementSteps: BridgesRefinementSteps;
  refinementGoal: BridgesRefinementGoal;
  layoutSymmetry: BridgesLayoutSymmetry;
};

export type BridgesProblemIdentity = {
  generatorVersion: typeof BRIDGES_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: BridgesGenerationConditions;
};

export type BridgesRecordedProblemIdentity = RecordedProblemIdentity;

export type BridgesIdentifiedProblem = {
  problem: BridgesProblem;
  identity: BridgesProblemIdentity;
};

function toPercent(rate: number): number {
  return Math.round(rate * 100);
}

/** 生成条件ごとに乱数系列を分けるため、条件をseedに含める。 */
export function createBridgesProblemIdentity(
  conditions: BridgesGenerationConditions,
  candidateIndex: number,
): BridgesProblemIdentity {
  const {
    size,
    islandDensity,
    doubleBridgeRate,
    extraBridgeRate,
    splitRate,
    refinementSteps,
    refinementGoal,
    layoutSymmetry,
  } = conditions;
  const symmetry = layoutSymmetry === "point" ? "-pt" : "";
  return {
    generatorVersion: BRIDGES_GENERATOR_VERSION,
    seed: `br-${size}-d${toPercent(islandDensity)}-p${toPercent(doubleBridgeRate)}-e${toPercent(extraBridgeRate)}-s${toPercent(splitRate)}-r${refinementSteps}-${refinementGoal}${symmetry}-${candidateIndex}`,
    conditions: {
      size,
      islandDensity,
      doubleBridgeRate,
      extraBridgeRate,
      splitRate,
      refinementSteps,
      refinementGoal,
      layoutSymmetry,
    },
  };
}

function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  return values.some((candidate) => candidate === value);
}

export function isBridgesGenerationConditions(
  value: unknown,
): value is BridgesGenerationConditions {
  return (
    isRecordObject(value) &&
    isOneOf(bridgesBoardSizes, value.size) &&
    isOneOf(bridgesIslandDensities, value.islandDensity) &&
    isOneOf(bridgesDoubleBridgeRates, value.doubleBridgeRate) &&
    isOneOf(bridgesExtraBridgeRates, value.extraBridgeRate) &&
    isOneOf(bridgesSplitRates, value.splitRate) &&
    isOneOf(bridgesRefinementSteps, value.refinementSteps) &&
    isOneOf(bridgesRefinementGoals, value.refinementGoal) &&
    isOneOf(bridgesLayoutSymmetries, value.layoutSymmetry)
  );
}

export function isCurrentBridgesProblemIdentity(
  value: unknown,
): value is BridgesProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === BRIDGES_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isBridgesGenerationConditions(value.conditions)
  );
}

export function isBridgesRecordedProblemIdentity(
  value: unknown,
): value is BridgesRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: BRIDGES_GENERATOR_VERSION,
    isProblemIdentity: isCurrentBridgesProblemIdentity,
  });
}

/**
 * プレイ画面は正方形の枠に盤面を描き、押した位置を同じ枠から求めるので、正方形でない盤面は受け付けない。
 * 一意解であることは探索を要するので、ここでは確かめない（問題集の生成と検証で確かめる）。
 */
export function assertBridgesProblem(problem: BridgesProblem): void {
  assertBridgesBoard(problem);
  if (
    problem.width !== problem.height ||
    !bridgesBoardSizes.some((size) => size === problem.width)
  ) {
    throw new RangeError(
      `Bridges problem must be a square board of ${bridgesBoardSizes.join(", ")} cells`,
    );
  }
}
