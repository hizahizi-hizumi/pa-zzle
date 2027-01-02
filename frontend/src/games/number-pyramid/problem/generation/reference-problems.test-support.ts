import { numberPyramidReadingLimits } from "@/games/number-pyramid/problem/difficulty-analysis";
import { stackNumberPyramidBase } from "@/games/number-pyramid/problem/generation/answer-index";
import { showNumberPyramidClues } from "@/games/number-pyramid/problem/generation/candidate";
import reference from "@/games/number-pyramid/problem/generation/difficulty-reference.json";
import type { NumberPyramidReadingLimits } from "@/games/number-pyramid/problem/generation/read-model";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

function toBoard({
  bottom,
  clues,
}: {
  bottom: readonly number[];
  clues: readonly number[];
}): NumberPyramidBoard {
  return showNumberPyramidClues(
    { baseSize: bottom.length, cells: stackNumberPyramidBase(bottom) },
    new Set(clues),
  );
}

/** 期待値を書き出した調査コードの数え方。 */
export const referenceReadingLimits: NumberPyramidReadingLimits = {
  ...numberPyramidReadingLimits,
  calculatesSubstitutions: false,
  readsNeighborSums: false,
};

/** 導入調査の調査コードが書き出した期待値（difficulty-reference.json の `source`）。 */
export const referenceProblems = reference.problems.map((expected) => ({
  expected,
  clues: toBoard(expected),
}));

/** 調査コードが、読みだけでは解けないとした問題。 */
export const unratedReferenceBoards = reference.unrated.map(toBoard);
