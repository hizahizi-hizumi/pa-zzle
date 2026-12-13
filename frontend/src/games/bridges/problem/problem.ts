import {
  assertBridgesBoard,
  type BridgesBoard,
} from "@/games/bridges/puzzle/board";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import { isNonEmptyString, isRecordObject } from "@/lib/type-guards";

/**
 * 1問を遊ぶためのデータ。盤面（島の位置と数字）だけを持ち、解の橋は持たない。
 * クリアは規則で判定し（`isBridgesSolved`）、問題は一意解なので解との照合は要らない。
 */
export type BridgesProblem = BridgesBoard;

export const bridgesBoardSizes = [6, 7, 8, 9, 10] as const;

export type BridgesBoardSize = (typeof bridgesBoardSizes)[number];

/**
 * 置く島の数（盤面のマスの数に対する割合。島の数はこれを掛けて切り上げた数ちょうど）。届く前に置けなくなった盤面は作り直す。
 * 0.3 は 7×7 以上で、広げた盤面が島の数に届く割合が 1% に満たず、作り直す回数の上限に届くので置かない。
 */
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

/**
 * 島の配置の対称。`point` は盤面の中心について点対称に置く。読みの手順は対称にならない。
 */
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

/**
 * 生成条件と候補番号から identity を作る。seed は条件ごとに別の系列になるよう条件を含め、割合は百分率の整数で書く。
 * 点対称の配置は、候補番号の前に `pt` を足す。
 * 例: 10×10・島の割合0.22・2本0.65・輪0.25・分割0.45・磨く回数 500・磨く向き closure・候補番号 3 は
 * `br-10-d22-p65-e25-s45-r500-closure-3`、点対称なら `br-10-d22-p65-e25-s45-r500-closure-pt-3`。
 */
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
