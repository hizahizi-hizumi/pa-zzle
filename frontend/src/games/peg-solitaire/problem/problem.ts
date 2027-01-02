import {
  isNonEmptyString,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type {
  PegSolitaireBoard,
  PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import {
  isPegSolitaireCleared,
  isPegSolitaireStuck,
} from "@/games/peg-solitaire/puzzle/rules";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

export type PegSolitaireProblem = {
  board: PegSolitaireBoard;
  initialPegs: PegSolitairePegs;
};

export const PEG_SOLITAIRE_GENERATOR_VERSION = "1";

export type PegSolitaireGenerationConditions = {
  pegCount: number;
};

/**
 * `seed` は乱数の種ではなく、始めの並びを書いた文字列（`encodePegSolitairePegs`）。それだけで問題が決まるので、
 * 候補の作り方を変えても、同じ identity からは同じ問題ができる。
 */
export type PegSolitaireProblemIdentity = {
  generatorVersion: typeof PEG_SOLITAIRE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: PegSolitaireGenerationConditions;
};

export type PegSolitaireRecordedProblemIdentity = RecordedProblemIdentity;

export type PegSolitaireIdentifiedProblem = {
  problem: PegSolitaireProblem;
  identity: PegSolitaireProblemIdentity;
};

export function assertPegSolitaireProblem({
  board,
  initialPegs,
}: PegSolitaireProblem): void {
  if (initialPegs.length !== board.holes.length) {
    throw new RangeError("Peg Solitaire pegs must cover the holes");
  }
  if (
    isPegSolitaireCleared(initialPegs) ||
    isPegSolitaireStuck(board, initialPegs)
  ) {
    throw new RangeError("Peg Solitaire problem must start with a jump");
  }
}

export function isCurrentPegSolitaireProblemIdentity(
  value: unknown,
): value is PegSolitaireProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === PEG_SOLITAIRE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isRecordObject(value.conditions) &&
    isPositiveInteger(value.conditions.pegCount)
  );
}

export function isPegSolitaireRecordedProblemIdentity(
  value: unknown,
): value is PegSolitaireRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: PEG_SOLITAIRE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentPegSolitaireProblemIdentity,
  });
}
