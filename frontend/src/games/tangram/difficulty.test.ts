import {
  assessTangramDifficulty,
  type TangramDifficultyAssessment,
} from "@/games/tangram/difficulty";
import { analyzeTangramDifficulty } from "@/games/tangram/problem/difficulty-analysis";
import researchCases from "@/games/tangram/problem/generation/research-candidate-cases.json";
import { parseTangramOutline } from "@/games/tangram/puzzle/notation";

function summarizeAssessment(assessment: TangramDifficultyAssessment): string {
  switch (assessment.status) {
    case "classified":
      return assessment.difficulty;
    case "out-of-range":
      return assessment.reason === "view-dependent"
        ? "view-dependent"
        : "out-of-range";
    default:
      return assessment.status;
  }
}

describe("assessTangramDifficulty", () => {
  const silhouettes = researchCases.flatMap(({ seed, outline, assessment }) =>
    outline === null
      ? []
      : [
          {
            seed,
            expected: assessment,
            analysis: analyzeTangramDifficulty(parseTangramOutline(outline)),
          },
        ],
  );

  test.each(silhouettes)(
    "$seed の影を、調査と同じ $expected に分けること",
    ({ analysis, expected }) => {
      const assessment = assessTangramDifficulty(analysis);

      expect(summarizeAssessment(assessment)).toBe(expected);
    },
  );
});
