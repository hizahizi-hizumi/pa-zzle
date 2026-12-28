import {
  isNonEmptyString,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  countLightsOffCells,
  type LightsOffBoard,
  type LightsOffCellFlags,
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
