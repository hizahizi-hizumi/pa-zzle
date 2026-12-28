import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  countLightsOffCells,
  isLightsOffPressableCell,
  type LightsOffBoard,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

export type LightsOffProblem = {
  board: LightsOffBoard;
  initialLights: LightsOffCellFlags;
};

export const LIGHTS_OFF_GENERATOR_VERSION = "1";

export const lightsOffBoardSizes = [5, 6, 7] as const;

export type LightsOffBoardSize = (typeof lightsOffBoardSizes)[number];

export type LightsOffGenerationConditions = {
  size: LightsOffBoardSize;
  holeCount: number;
  pressCount: number;
};

/**
 * `seed` は乱数の種ではなく、答えの押すマスを書いた盤（`formatLightsOffGrid`）。それだけで問題が決まるので、
 * 候補の作り方を変えても、同じ identity からは同じ問題ができる。
 */
export type LightsOffProblemIdentity = {
  generatorVersion: typeof LIGHTS_OFF_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: LightsOffGenerationConditions;
};

/**
 * 読むモデルが問題を読み切るまでの量。速さの基準時間に使うのは `totalCost` だけで、ほかの2つは問題集の検証と分析に使う。
 * - `stepCount`: 必ず押すマスを見つけて押すまでを1段としたときの、段の数。
 * - `heaviestStepCost`: 1段のうち、押すマスの1つを決めるのに頭の中で押すマスの数の、いちばん多い段の値。
 * - `totalCost`: その数の、全部の段の和。
 */
export type LightsOffReadingWorkload = {
  stepCount: number;
  heaviestStepCost: number;
  totalCost: number;
};

export type LightsOffRecordedProblemIdentity = RecordedProblemIdentity;

export type LightsOffIdentifiedProblem = {
  problem: LightsOffProblem;
  identity: LightsOffProblemIdentity;
};

export function assertLightsOffProblem({
  board,
  initialLights,
}: LightsOffProblem): void {
  if (initialLights.length !== countLightsOffCells(board)) {
    throw new RangeError("Lights Off lights must cover the board");
  }
  if (areAllLightsOff(initialLights)) {
    throw new RangeError("Lights Off problem must start with a light on");
  }
  if (
    listFlaggedLightsOffCells(initialLights).some(
      (cellIndex) => !isLightsOffPressableCell(board, cellIndex),
    )
  ) {
    throw new RangeError("Lights Off hole must not have a light");
  }
}

export function isLightsOffBoardSize(
  value: unknown,
): value is LightsOffBoardSize {
  return lightsOffBoardSizes.some((size) => size === value);
}

export function isCurrentLightsOffProblemIdentity(
  value: unknown,
): value is LightsOffProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === LIGHTS_OFF_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isRecordObject(value.conditions) &&
    isLightsOffBoardSize(value.conditions.size) &&
    isNonNegativeInteger(value.conditions.holeCount) &&
    isPositiveInteger(value.conditions.pressCount)
  );
}

export function isLightsOffRecordedProblemIdentity(
  value: unknown,
): value is LightsOffRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: LIGHTS_OFF_GENERATOR_VERSION,
    isProblemIdentity: isCurrentLightsOffProblemIdentity,
  });
}
