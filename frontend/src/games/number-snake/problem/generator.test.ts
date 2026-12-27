import {
  getNumberSnakeCandidateConditions,
  type NumberSnakeDifficulty,
} from "@/games/number-snake/difficulty";
import { encodeNumberSnakePath } from "@/games/number-snake/problem/encoded-path";
import researchCases from "@/games/number-snake/problem/generation/research-difficulty-cases.json";
import { generateNumberSnakeProblem } from "@/games/number-snake/problem/generator";
import {
  NUMBER_SNAKE_GENERATOR_VERSION,
  type NumberSnakeProblemIdentity,
} from "@/games/number-snake/problem/problem";

function identityOf(
  difficulty: NumberSnakeDifficulty,
  candidateNumber: number,
): NumberSnakeProblemIdentity {
  const { hidingConditionIndex: _, ...conditions } =
    getNumberSnakeCandidateConditions(difficulty, candidateNumber);
  return {
    generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions,
  };
}

describe("generateNumberSnakeProblem", () => {
  test.each(researchCases.cases)(
    "調査と同じ問題を、同じ量の確かめで作ること（レベル $level の候補 $candidateNumber）",
    ({ level, candidateNumber, encodedPath, nodeLimitHitCount, nodeCount }) => {
      const generated = generateNumberSnakeProblem(
        identityOf(level as NumberSnakeDifficulty, candidateNumber),
      );

      expect(
        encodeNumberSnakePath(generated.problem, generated.answerPath),
      ).toBe(encodedPath);
      expect(generated).toMatchObject({ nodeLimitHitCount, nodeCount });
    },
  );

  test("版の違う identity を拒むこと", () => {
    const act = () =>
      generateNumberSnakeProblem({
        ...identityOf("1", 0),
        generatorVersion: "0" as typeof NUMBER_SNAKE_GENERATOR_VERSION,
      });

    expect(act).toThrow(RangeError);
  });
});
