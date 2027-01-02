import {
  listNumberPyramidPoolEntries,
  listNumberPyramidPoolProblemIds,
  toNumberPyramidPooledProblem,
} from "@/games/number-pyramid/problem/problem-pool";
import {
  canSelectNumberPyramidProblemById,
  restoreNumberPyramidProblem,
  selectNumberPyramidProblemById,
} from "@/games/number-pyramid/problem-selection";

const problemId = listNumberPyramidPoolProblemIds("3")[0]!;
const selected = selectNumberPyramidProblemById("3", problemId)!;

describe("selectNumberPyramidProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const problem = selectNumberPyramidProblemById("3", problemId);

    expect(problem).toEqual(
      toNumberPyramidPooledProblem(listNumberPyramidPoolEntries("3")[0]!),
    );
  });
});

describe("canSelectNumberPyramidProblemById", () => {
  const cases = [
    ["その難易度の問題 ID は引ける", "3", problemId, true],
    ["別の難易度の問題 ID は引けない", "4", problemId, false],
    ["問題集に無い ID は引けない", "3", "unknown", false],
  ] as const;

  test.each(cases)("%sと答えること", (_, difficulty, id, expected) => {
    const selectable = canSelectNumberPyramidProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});

describe("restoreNumberPyramidProblem", () => {
  test("identity から同じ問題を復元すること", () => {
    const restored = restoreNumberPyramidProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("問題集に無い identity は復元しないこと", () => {
    const restored = restoreNumberPyramidProblem({
      ...selected.identity,
      seed: "missing",
    });

    expect(restored).toBeNull();
  });
});
