import {
  classifyNumberPyramidReading,
  type NumberPyramidDifficulty,
} from "@/games/number-pyramid/difficulty";
import {
  listNumberPyramidArrangements,
  listUniqueNumberPyramidClueSets,
  stackNumberPyramidBase,
} from "@/games/number-pyramid/problem/generation/answer-index";
import { showNumberPyramidClues } from "@/games/number-pyramid/problem/generation/candidate";

export type EnumeratedNumberPyramidProblem = {
  difficulty: NumberPyramidDifficulty;
  clueCellIndices: readonly number[];
};

/** 下の段の答えの全部。左右を裏返すと重なる2つは、左端の小さいほうだけを挙げる。 */
export function listNumberPyramidAnswersUpToMirror(
  baseSize: number,
): (readonly number[])[] {
  return listNumberPyramidArrangements(baseSize).filter(
    (values) => values[0]! < values.at(-1)!,
  );
}

/** 1つの答えから、見せるマスの組を全部試して作れる、分類を通る問題の全部。 */
export function enumerateNumberPyramidProblems(
  baseValues: readonly number[],
): EnumeratedNumberPyramidProblem[] {
  const baseSize = baseValues.length;
  const cells = stackNumberPyramidBase(baseValues);
  // 空きが下の段のマスの数までの問題は、分類で必ず外れる。
  const maximumClueCount = cells.length - baseSize - 1;
  return listUniqueNumberPyramidClueSets(
    cells,
    baseSize,
    maximumClueCount,
  ).flatMap((clueCellIndices) => {
    const assessment = classifyNumberPyramidReading(
      showNumberPyramidClues({ baseSize, cells }, new Set(clueCellIndices)),
    );
    return assessment.status === "classified"
      ? [{ difficulty: assessment.difficulty, clueCellIndices }]
      : [];
  });
}
