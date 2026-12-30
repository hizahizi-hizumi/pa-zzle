import {
  listLightsOffPoolEntries,
  listLightsOffPoolProblemIds,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";
import {
  canSelectLightsOffProblemById,
  restoreLightsOffProblem,
  selectLightsOffProblemById,
} from "@/games/lights-off/problem-selection";

const problemId = listLightsOffPoolProblemIds("3")[0]!;
const selected = selectLightsOffProblemById("3", problemId)!;

describe("selectLightsOffProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const problem = selectLightsOffProblemById("3", problemId);

    expect(problem).toEqual(
      toLightsOffPooledProblem(listLightsOffPoolEntries("3")[0]!),
    );
  });
});

describe("canSelectLightsOffProblemById", () => {
  const cases = [
    ["その難易度の問題 ID は引ける", "3", problemId, true],
    ["別の難易度の問題 ID は引けない", "4", problemId, false],
    ["問題集に無い ID は引けない", "3", "unknown", false],
  ] as const;

  test.each(cases)("%sと答えること", (_, difficulty, id, expected) => {
    const selectable = canSelectLightsOffProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});

describe("restoreLightsOffProblem", () => {
  test("identity から同じ問題を復元すること", () => {
    const restored = restoreLightsOffProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("問題集に無い identity は復元しないこと", () => {
    const restored = restoreLightsOffProblem({
      ...selected.identity,
      seed: "missing",
    });

    expect(restored).toBeNull();
  });
});
