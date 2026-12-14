import type { MagicSquareGrid } from "@/games/magic-square/problem/generation/solver";
import {
  canonicalizeMagicSquareGrid,
  createMagicSquareProblemKeys,
  isSameMagicSquareKey,
  type MagicSquareProblemKeys,
  measureMagicSquareNearDistance,
} from "@/games/magic-square/problem/generation/symmetry";
import { magicSquareExampleSquares } from "@/games/magic-square/puzzle/example-squares";

// 近さ6以下まで除くと4×4の供給が枯れかける（魔方陣供給実験）。
export const MAGIC_SQUARE_NEAR_DISTANCE_LIMIT = 4;

// 答えは採否を決める間だけ持ち、問題集に保存しない。
export type MagicSquarePoolCandidate = {
  givens: MagicSquareGrid;
  solution: MagicSquareGrid;
  keys: MagicSquareProblemKeys;
};

export function createMagicSquarePoolCandidate(
  givens: MagicSquareGrid,
  solution: MagicSquareGrid,
): MagicSquarePoolCandidate {
  return {
    givens,
    solution,
    keys: createMagicSquareProblemKeys(givens, solution),
  };
}

let exampleSolutionKeys: readonly (readonly number[])[] | null = null;

export function listMagicSquareExampleSolutionKeys(): readonly (readonly number[])[] {
  if (exampleSolutionKeys === null) {
    exampleSolutionKeys = Object.values(magicSquareExampleSquares).map(
      (square) => canonicalizeMagicSquareGrid(square, "G", true),
    );
  }
  return exampleSolutionKeys;
}

export function isMagicSquareExampleAnswer(solution: MagicSquareGrid): boolean {
  const key = canonicalizeMagicSquareGrid(solution, "G", true);
  return listMagicSquareExampleSolutionKeys().some((exampleKey) =>
    isSameMagicSquareKey(exampleKey, key),
  );
}

export type MagicSquarePoolDecision =
  | { kind: "accept" }
  | { kind: "example" }
  | { kind: "duplicate"; partner: number }
  | { kind: "same-answer-d4"; partner: number }
  | { kind: "near"; partner: number; distance: number };

export function judgeMagicSquarePoolCandidate(
  candidate: MagicSquarePoolCandidate,
  accepted: readonly MagicSquarePoolCandidate[],
): MagicSquarePoolDecision {
  const { keys } = candidate;
  if (isMagicSquareExampleAnswer(candidate.solution)) {
    return { kind: "example" };
  }
  const duplicate = accepted.findIndex((other) =>
    isSameMagicSquareKey(other.keys.problem, keys.problem),
  );
  if (duplicate >= 0) {
    return { kind: "duplicate", partner: duplicate };
  }
  if (candidate.solution.length === 16) {
    const sameAnswer = accepted.findIndex(
      (other) =>
        other.solution.length === 16 &&
        isSameMagicSquareKey(other.keys.solutionD4, keys.solutionD4),
    );
    if (sameAnswer >= 0) {
      return { kind: "same-answer-d4", partner: sameAnswer };
    }
  }
  for (const [partner, other] of accepted.entries()) {
    if (!isSameMagicSquareKey(other.keys.solution, keys.solution)) {
      continue;
    }
    const distance = measureMagicSquareNearDistance(other, candidate);
    if (distance !== null && distance <= MAGIC_SQUARE_NEAR_DISTANCE_LIMIT) {
      return { kind: "near", partner, distance };
    }
  }
  return { kind: "accept" };
}
