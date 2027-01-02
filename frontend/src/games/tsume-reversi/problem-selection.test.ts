import {
  listTsumeReversiPoolEntries,
  listTsumeReversiPoolProblemIds,
  toTsumeReversiPooledProblem,
} from "@/games/tsume-reversi/problem/problem-pool";
import {
  canSelectTsumeReversiProblemById,
  restoreTsumeReversiProblem,
  selectTsumeReversiProblemById,
} from "@/games/tsume-reversi/problem-selection";

const problemId = listTsumeReversiPoolProblemIds("3")[0]!;
const selected = selectTsumeReversiProblemById("3", problemId)!;

describe("selectTsumeReversiProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const problem = selectTsumeReversiProblemById("3", problemId);

    expect(problem).toEqual(
      toTsumeReversiPooledProblem(listTsumeReversiPoolEntries("3")[0]!),
    );
  });
});

describe("canSelectTsumeReversiProblemById", () => {
  const cases = [
    ["その難易度の問題 ID は引ける", "3", problemId, true],
    ["別の難易度の問題 ID は引けない", "4", problemId, false],
    ["問題集に無い ID は引けない", "3", "unknown", false],
  ] as const;

  test.each(cases)("%sと答えること", (_, difficulty, id, expected) => {
    const selectable = canSelectTsumeReversiProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});

describe("restoreTsumeReversiProblem", () => {
  test("identity から同じ問題を復元すること", () => {
    const restored = restoreTsumeReversiProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("問題集に無い identity は復元しないこと", () => {
    const restored = restoreTsumeReversiProblem({
      ...selected.identity,
      seed: "missing",
    });

    expect(restored).toBeNull();
  });
});
