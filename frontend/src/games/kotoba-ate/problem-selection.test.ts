import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import { listKotobaAtePoolProblemIds } from "@/games/kotoba-ate/problem/problem-pool";
import {
  canSelectKotobaAteProblemById,
  restoreKotobaAteProblem,
  selectKotobaAteProblemById,
  selectKotobaAteProblemForDifficulty,
} from "@/games/kotoba-ate/problem-selection";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { createProblemId } from "@/games/problem-id";

describe("selectKotobaAteProblemForDifficulty", () => {
  test.each(["1", "5"] as const)(
    "レベル %s の問題集にある問題を選ぶこと",
    (difficulty) => {
      const { identity } = selectKotobaAteProblemForDifficulty(
        difficulty,
        "seed",
      );

      expect(listKotobaAtePoolProblemIds(difficulty)).toContain(
        createProblemId(identity),
      );
    },
  );
});

describe("selectKotobaAteProblemById", () => {
  const selected = selectKotobaAteProblemForDifficulty("2", "seed");
  const problemId = createProblemId(selected.identity);

  test("選んだ問題をその問題 ID で引けること", () => {
    const found = selectKotobaAteProblemById("2", problemId);

    expect(found).toEqual(selected);
  });

  describe("別の難易度の問題集の ID の場合", () => {
    test("null を返すこと", () => {
      const found = selectKotobaAteProblemById("4", problemId);
      const canSelect = canSelectKotobaAteProblemById("4", problemId);

      expect({ found, canSelect }).toEqual({ found: null, canSelect: false });
    });
  });
});

describe("restoreKotobaAteProblem", () => {
  const selected = selectKotobaAteProblemForDifficulty("4", "seed");

  test("識別情報から問題集の問題を作り直すこと", () => {
    const restored = restoreKotobaAteProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test.each([
    [
      "問題集に無い問題",
      createKotobaAteProblemIdentity({
        opener: "あ".repeat(KOTOBA_ATE_WORD_LENGTH),
        answer: "か".repeat(KOTOBA_ATE_WORD_LENGTH),
      }),
    ],
    ["版が違う", { generatorVersion: "0", seed: "old", conditions: {} }],
  ])("%s の識別情報には null を返すこと", (_, identity) => {
    const restored = restoreKotobaAteProblem(identity);

    expect(restored).toBeNull();
  });
});
