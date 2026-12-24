import { assessMake24Difficulty } from "@/games/make-24/difficulty";
import { analyzeMake24Difficulty } from "@/games/make-24/problem/difficulty-analysis";
import researchReference from "@/games/make-24/problem/generation/research-reference.json";
import { MAKE_24_MAXIMUM_NUMBER } from "@/games/make-24/problem/problem";
import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/rules";

function listAscendingNumbers(count: number, minimum = 1): number[][] {
  if (count === 0) {
    return [[]];
  }
  return Array.from(
    { length: MAKE_24_MAXIMUM_NUMBER - minimum + 1 },
    (_, index) => minimum + index,
  ).flatMap((number) =>
    listAscendingNumbers(count - 1, number).map((rest) => [number, ...rest]),
  );
}

/** research-reference.json の1行と同じ形で書く。24を作れない組は `null`。 */
function describeAssessment(numbers: readonly number[]): string | null {
  const analysis = analyzeMake24Difficulty({ numbers });
  const assessment = assessMake24Difficulty(analysis);
  if (analysis.status === "invalid" || assessment.status === "invalid") {
    return null;
  }
  const {
    formStage,
    reachableFirstCalculationCount,
    firstCalculationCount,
    writtenTokenCount,
  } = analysis.features;
  return [
    numbers.join("."),
    formStage,
    reachableFirstCalculationCount,
    firstCalculationCount,
    writtenTokenCount,
    assessment.status === "classified"
      ? assessment.difficulty
      : assessment.reason,
  ].join(" ");
}

describe("assessMake24Difficulty", () => {
  const assessments =
    listAscendingNumbers(MAKE_24_CARD_COUNT).map(describeAssessment);

  test("1から13までの全部の組で、段・最初の計算の数・式の長さ・レベルが調査と一致し、残りは24を作れないこと", () => {
    const solvable = assessments.filter((assessment) => assessment !== null);

    expect(assessments).toHaveLength(1_820);
    expect(solvable).toEqual(researchReference.rows);
  });
});
