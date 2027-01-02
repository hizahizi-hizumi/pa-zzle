import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import { stackNumberPyramidBase } from "@/games/number-pyramid/problem/generation/answer-index";
import type { NumberPyramidCandidate } from "@/games/number-pyramid/problem/generation/candidate";
import {
  mirrorNumberPyramidCandidate,
  mirrorNumberPyramidCells,
} from "@/games/number-pyramid/problem/generation/symmetry";
import { listNumberPyramidSums } from "@/games/number-pyramid/puzzle/board";

/** 同じマスに同じ数が見えている割合が、これを超える2問は、始めの見た目が近いとみなす。 */
export const NUMBER_PYRAMID_NEAR_SHARE_LIMIT = 0.5;

export type NumberPyramidPoolDecision =
  | "accept"
  | "same-answer"
  | "position-full"
  | "near";

type ShownNumbers = ReadonlyMap<number, number>;

/** 候補と、似た問題を探すために比べる所。 */
export type NumberPyramidPoolProblem = {
  difficulty: NumberPyramidDifficulty;
  candidate: NumberPyramidCandidate;
  /** 左右を裏返した答えは、同じ値になる。 */
  answerKey: string;
  /** 考え始める盤の形。見せるマスが違っても、始めの足し引きの後に埋まる位置が同じなら、同じ値になる。 */
  position: string;
  shown: ShownNumbers;
  mirroredShown: ShownNumbers;
};

/** 左右のどちらの向きで書いても、同じ値になる。 */
function getMirrorInsensitiveKey(
  baseSize: number,
  values: readonly number[],
  mirrored: readonly number[],
): string {
  const [first] = [values, mirrored].map((side) => side.join()).sort();
  return `${baseSize}:${first}`;
}

/** 見えているマスと、始めの足し引きだけで埋まるマス。 */
function fillBySums(
  baseSize: number,
  clueCellIndices: readonly number[],
): number[] {
  const filled = new Set(clueCellIndices);
  const groups = listNumberPyramidSums(baseSize).map(
    ({ totalCellIndex, addendCellIndices }) => [
      totalCellIndex,
      ...addendCellIndices,
    ],
  );
  for (let previousSize = -1; previousSize < filled.size; ) {
    previousSize = filled.size;
    for (const group of groups) {
      const empty = group.filter((cellIndex) => !filled.has(cellIndex));
      if (empty.length === 1) {
        filled.add(empty[0]!);
      }
    }
  }
  return [...filled].sort((left, right) => left - right);
}

function listShownNumbers({
  baseValues,
  clueCellIndices,
}: NumberPyramidCandidate): ShownNumbers {
  const cells = stackNumberPyramidBase(baseValues);
  return new Map(
    clueCellIndices.map((cellIndex) => [cellIndex, cells[cellIndex]!]),
  );
}

export function describeNumberPyramidPoolProblem(
  difficulty: NumberPyramidDifficulty,
  candidate: NumberPyramidCandidate,
): NumberPyramidPoolProblem {
  const { baseValues, clueCellIndices } = candidate;
  const baseSize = baseValues.length;
  const filled = fillBySums(baseSize, clueCellIndices);
  return {
    difficulty,
    candidate,
    answerKey: getMirrorInsensitiveKey(
      baseSize,
      baseValues,
      baseValues.toReversed(),
    ),
    position: getMirrorInsensitiveKey(
      baseSize,
      filled,
      mirrorNumberPyramidCells(baseSize, filled),
    ),
    shown: listShownNumbers(candidate),
    mirroredShown: listShownNumbers(mirrorNumberPyramidCandidate(candidate)),
  };
}

/** 同じ大きさの2問を、似て見えるほうの向きで比べる。 */
function looksNear(
  { shown }: NumberPyramidPoolProblem,
  other: NumberPyramidPoolProblem,
): boolean {
  const sharedCounts = [other.shown, other.mirroredShown].map(
    (numbers) =>
      [...numbers].filter(
        ([cellIndex, value]) => shown.get(cellIndex) === value,
      ).length,
  );
  return (
    Math.max(...sharedCounts) >
    Math.max(shown.size, other.shown.size) * NUMBER_PYRAMID_NEAR_SHARE_LIMIT
  );
}

/**
 * `accepted` は、ほかのレベルを含む、先に採った問題の全部。
 * `positionLimit` は、同じレベル・同じ大きさで、考え始める盤の形が同じ問題を採る数。
 */
export function judgeNumberPyramidPoolProblem(
  problem: NumberPyramidPoolProblem,
  accepted: readonly NumberPyramidPoolProblem[],
  positionLimit: number,
): NumberPyramidPoolDecision {
  const baseSize = problem.candidate.baseValues.length;
  const sameSize = accepted.filter(
    ({ candidate }) => candidate.baseValues.length === baseSize,
  );
  if (sameSize.some(({ answerKey }) => answerKey === problem.answerKey)) {
    return "same-answer";
  }
  const samePositionCount = sameSize.filter(
    ({ difficulty, position }) =>
      difficulty === problem.difficulty && position === problem.position,
  ).length;
  if (samePositionCount >= positionLimit) {
    return "position-full";
  }
  return sameSize.some((other) => looksNear(problem, other))
    ? "near"
    : "accept";
}
