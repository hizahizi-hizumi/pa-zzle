import {
  listTangramPoolEntries,
  listTangramPoolProblemIds,
  toTangramPooledProblem,
} from "@/games/tangram/problem/problem-pool";
import {
  canSelectTangramProblemById,
  restoreTangramProblem,
  selectTangramProblemById,
} from "@/games/tangram/problem-selection";

const problemId = listTangramPoolProblemIds("3")[0]!;
const selected = selectTangramProblemById("3", problemId)!;

describe("selectTangramProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const problem = selectTangramProblemById("3", problemId);

    expect(problem).toEqual(
      toTangramPooledProblem(listTangramPoolEntries("3")[0]!),
    );
  });
});

describe("canSelectTangramProblemById", () => {
  const cases = [
    ["その難易度の問題 ID は引ける", "3", problemId, true],
    ["別の難易度の問題 ID は引けない", "4", problemId, false],
    ["問題集に無い ID は引けない", "3", "unknown", false],
  ] as const;

  test.each(cases)("%sと答えること", (_, difficulty, id, expected) => {
    const selectable = canSelectTangramProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});

describe("restoreTangramProblem", () => {
  test("identity から同じ問題を復元すること", () => {
    const restored = restoreTangramProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("問題集に無い identity は復元しないこと", () => {
    const restored = restoreTangramProblem({
      ...selected.identity,
      seed: "missing",
    });

    expect(restored).toBeNull();
  });
});
