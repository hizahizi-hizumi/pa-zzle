import {
  listMatchstickPoolEntries,
  listMatchstickPoolProblemIds,
  toMatchstickPooledProblem,
} from "@/games/matchstick/problem/problem-pool";
import {
  canSelectMatchstickProblemById,
  restoreMatchstickProblem,
  selectMatchstickProblemById,
} from "@/games/matchstick/problem-selection";

const problemId = listMatchstickPoolProblemIds("3")[0]!;
const selected = selectMatchstickProblemById("3", problemId)!;

describe("selectMatchstickProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const problem = selectMatchstickProblemById("3", problemId);

    expect(problem).toEqual(
      toMatchstickPooledProblem(listMatchstickPoolEntries("3")[0]!),
    );
  });
});

describe("canSelectMatchstickProblemById", () => {
  const cases = [
    ["その難易度の問題 ID は引ける", "3", problemId, true],
    ["別の難易度の問題 ID は引けない", "4", problemId, false],
    ["問題集に無い ID は引けない", "3", "unknown", false],
  ] as const;

  test.each(cases)("%sと答えること", (_, difficulty, id, expected) => {
    const selectable = canSelectMatchstickProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});

describe("restoreMatchstickProblem", () => {
  test("identity から同じ問題を復元すること", () => {
    const restored = restoreMatchstickProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("問題集に無い identity は復元しないこと", () => {
    const restored = restoreMatchstickProblem({
      ...selected.identity,
      seed: "missing",
    });

    expect(restored).toBeNull();
  });
});
