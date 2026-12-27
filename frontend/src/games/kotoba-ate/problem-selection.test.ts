import { createProblemId } from "@pa-zzle/shared/problem-id";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import {
  listKotobaAtePoolEntries,
  toKotobaAtePooledProblem,
} from "@/games/kotoba-ate/problem/problem-pool";
import {
  canSelectKotobaAteProblemById,
  restoreKotobaAteProblem,
  selectKotobaAteProblemById,
} from "@/games/kotoba-ate/problem-selection";

describe("selectKotobaAteProblemById", () => {
  const selected = toKotobaAtePooledProblem(listKotobaAtePoolEntries("2")[0]!);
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
  const selected = toKotobaAtePooledProblem(listKotobaAtePoolEntries("4")[0]!);

  test("識別情報から問題集の問題を作り直すこと", () => {
    const restored = restoreKotobaAteProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test.each([
    [
      "問題集に無い問題",
      createKotobaAteProblemIdentity({
        answer: "か".repeat(4),
        openedIndex: 0,
      }),
    ],
    ["版が違う", { generatorVersion: "0", seed: "old", conditions: {} }],
  ])("%s の識別情報には null を返すこと", (_, identity) => {
    const restored = restoreKotobaAteProblem(identity);

    expect(restored).toBeNull();
  });
});
