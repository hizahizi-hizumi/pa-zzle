import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";
import {
  assertSkyscrapersBoard,
  type SkyscrapersBoard,
} from "@/games/skyscrapers/puzzle/board";

/** どの問題も答えは1つなので、答えは持たず、決まりを全部満たしたかでクリアを決める。 */
export type SkyscrapersProblem = {
  board: SkyscrapersBoard;
};

/** 問題集の作り方を変えて、同じ identity から別の問題ができるようになったら上げる。 */
export const SKYSCRAPERS_GENERATOR_VERSION = "2";

export const skyscrapersBoardSizes = [4, 5, 6, 7] as const;

export type SkyscrapersBoardSize = (typeof skyscrapersBoardSizes)[number];

/** 行か列1本で思い浮かべる並びの数の上限。 */
export const skyscrapersReadingWeightLimits = [4, 6, 12, 24] as const;

/** 縦と横の突き合わせで、仮に決めた後に基本の読みを当てる回数。0 は突き合わせを使わない。 */
export const skyscrapersCrossCheckRounds = [0, 1] as const;

/** 外の数字を残す割合の下限。 */
export const skyscrapersClueKeepRatios = [0, 0.4, 0.55] as const;

/** 外の数字を、この読みで解ける間だけ消していく。 */
export type SkyscrapersGenerationConditions = {
  size: SkyscrapersBoardSize;
  readingWeightLimit: (typeof skyscrapersReadingWeightLimits)[number];
  crossCheckRounds: (typeof skyscrapersCrossCheckRounds)[number];
  clueKeepRatio: (typeof skyscrapersClueKeepRatios)[number];
};

/** `seed` は候補番号（レベル × 1,000,000 + そのレベルの流れの中の番号）の10進表記。 */
export type SkyscrapersProblemIdentity = {
  generatorVersion: typeof SKYSCRAPERS_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: SkyscrapersGenerationConditions;
};

export type SkyscrapersRecordedProblemIdentity = RecordedProblemIdentity;

export type SkyscrapersIdentifiedProblem = {
  problem: SkyscrapersProblem;
  identity: SkyscrapersProblemIdentity;
};

/**
 * 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使い、難易度の判定には使わない。
 * 手詰まりは、基本の読みでは次が決まらず、並びを思い浮かべるか、形から高さを消すか、縦と横を突き合わせる所。
 * `crossCheckCount` は突き合わせる所、`heavyStallCount` は7通り以上の並びを思い浮かべる所、
 * `lightStallCount` は残りの軽い所の数。
 */
export type SkyscrapersSolveWorkload = {
  buildingCount: number;
  lightStallCount: number;
  heavyStallCount: number;
  crossCheckCount: number;
};

function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  return values.includes(value as T);
}

export function assertSkyscrapersProblem({ board }: SkyscrapersProblem): void {
  assertSkyscrapersBoard(board);
}

export function isCurrentSkyscrapersProblemIdentity(
  value: unknown,
): value is SkyscrapersProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }
  const { conditions } = value;
  return (
    value.generatorVersion === SKYSCRAPERS_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isOneOf(skyscrapersBoardSizes, conditions.size) &&
    isOneOf(skyscrapersReadingWeightLimits, conditions.readingWeightLimit) &&
    isOneOf(skyscrapersCrossCheckRounds, conditions.crossCheckRounds) &&
    isOneOf(skyscrapersClueKeepRatios, conditions.clueKeepRatio)
  );
}

export function isSkyscrapersRecordedProblemIdentity(
  value: unknown,
): value is SkyscrapersRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
    isProblemIdentity: isCurrentSkyscrapersProblemIdentity,
  });
}

export function isSkyscrapersSolveWorkload(
  value: unknown,
): value is SkyscrapersSolveWorkload {
  return (
    isRecordObject(value) &&
    isNonNegativeInteger(value.buildingCount) &&
    value.buildingCount > 0 &&
    isNonNegativeInteger(value.lightStallCount) &&
    isNonNegativeInteger(value.heavyStallCount) &&
    isNonNegativeInteger(value.crossCheckCount)
  );
}
