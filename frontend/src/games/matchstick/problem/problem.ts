import { isNonEmptyString, isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  createMatchstickBoard,
  isCorrectMatchstickEquation,
  isMatchstickSolved,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import {
  type MatchstickMoveLimit,
  type MatchstickPuzzle,
  matchstickMoveLimits,
} from "@/games/matchstick/puzzle/moves";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** 答えの式は持たず、並んだ式が正しいかでクリアを決める。 */
export type MatchstickProblem = MatchstickPuzzle;

export const MATCHSTICK_GENERATOR_VERSION = "1";

export type MatchstickGenerationConditions = {
  moveLimit: MatchstickMoveLimit;
};

/** `seed` は乱数の種ではなく、始めの式。動かす本数と合わせて、それだけで問題が決まる。 */
export type MatchstickProblemIdentity = {
  generatorVersion: typeof MATCHSTICK_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: MatchstickGenerationConditions;
};

export type MatchstickRecordedProblemIdentity = RecordedProblemIdentity;

export type MatchstickIdentifiedProblem = {
  problem: MatchstickProblem;
  identity: MatchstickProblemIdentity;
};

/** 問題を解くのに要る、考える量と動かす量。 */
export type MatchstickSolveWorkload = {
  moveLimit: MatchstickMoveLimit;
  /** 見ただけでは捨てられない式を計算で確かめるとき、答えに当たるまでに計算する数の平均。見て捨てる手間は入らない。 */
  calculationCount: number;
  /** 十の位を見て捨てずに確かめるときの、計算する数の平均。 */
  unfilteredCalculationCount: number;
};

export function assertMatchstickProblem({
  startBoard,
}: MatchstickProblem): void {
  if (readMatchstickEquation(startBoard) === null) {
    throw new RangeError("Matchstick problem must start with an equation");
  }
  if (isMatchstickSolved(startBoard)) {
    throw new RangeError("Matchstick problem must start with a wrong equation");
  }
}

export function createMatchstickProblem({
  seed,
  conditions: { moveLimit },
}: MatchstickProblemIdentity): MatchstickProblem {
  const problem = { startBoard: createMatchstickBoard(seed), moveLimit };
  assertMatchstickProblem(problem);
  return problem;
}

export function isMatchstickMoveLimit(
  value: unknown,
): value is MatchstickMoveLimit {
  return matchstickMoveLimits.some((limit) => limit === value);
}

function isWrongEquation(seed: unknown): seed is ProblemSeed {
  return (
    isNonEmptyString(seed) &&
    /^[\d+\-=]+$/.test(seed) &&
    !isCorrectMatchstickEquation(seed)
  );
}

export function isCurrentMatchstickProblemIdentity(
  value: unknown,
): value is MatchstickProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === MATCHSTICK_GENERATOR_VERSION &&
    isWrongEquation(value.seed) &&
    isRecordObject(value.conditions) &&
    isMatchstickMoveLimit(value.conditions.moveLimit)
  );
}

export function isMatchstickRecordedProblemIdentity(
  value: unknown,
): value is MatchstickRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: MATCHSTICK_GENERATOR_VERSION,
    isProblemIdentity: isCurrentMatchstickProblemIdentity,
  });
}
