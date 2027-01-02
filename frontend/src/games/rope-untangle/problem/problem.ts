import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";
import {
  assertRopeUntangleBoard,
  listEmptyHoles,
  type RopeUntangleBoard,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import { isRopeUntangleCleared } from "@/games/rope-untangle/puzzle/rules";

export type RopeUntangleProblem = {
  board: RopeUntangleBoard;
  initialRopes: RopeUntangleRopes;
};

export const ROPE_UNTANGLE_GENERATOR_VERSION = "1";

export type RopeUntangleGenerationConditions = {
  holeCount: number;
  ropeCount: number;
  pinnedEndCount: number;
};

/**
 * `seed` は乱数の種ではなく、始めの盤を書いた1行（`formatRopeUntangleArrangement`）。それだけで問題が決まるので、
 * 候補の作り方を変えても、同じ identity からは同じ問題ができる。
 */
export type RopeUntangleProblemIdentity = {
  generatorVersion: typeof ROPE_UNTANGLE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: RopeUntangleGenerationConditions;
};

export type RopeUntangleRecordedProblemIdentity = RecordedProblemIdentity;

export type RopeUntangleIdentifiedProblem = {
  problem: RopeUntangleProblem;
  identity: RopeUntangleProblemIdentity;
};

export function assertRopeUntangleProblem({
  board,
  initialRopes,
}: RopeUntangleProblem): void {
  assertRopeUntangleBoard(board, initialRopes);
  if (listEmptyHoles(board, initialRopes).length === 0) {
    throw new RangeError("Rope Untangle problem must have an empty hole");
  }
  if (isRopeUntangleCleared(initialRopes)) {
    throw new RangeError("Rope Untangle problem must start with a crossing");
  }
}

export function isCurrentRopeUntangleProblemIdentity(
  value: unknown,
): value is RopeUntangleProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === ROPE_UNTANGLE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isRecordObject(value.conditions) &&
    isPositiveInteger(value.conditions.holeCount) &&
    isPositiveInteger(value.conditions.ropeCount) &&
    isNonNegativeInteger(value.conditions.pinnedEndCount)
  );
}

export function isRopeUntangleRecordedProblemIdentity(
  value: unknown,
): value is RopeUntangleRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: ROPE_UNTANGLE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentRopeUntangleProblemIdentity,
  });
}
