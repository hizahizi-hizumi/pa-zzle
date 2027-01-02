import {
  listRopeUntanglePoolEntries,
  listRopeUntanglePoolProblemIds,
  toRopeUntanglePooledProblem,
} from "@/games/rope-untangle/problem/problem-pool";
import {
  canSelectRopeUntangleProblemById,
  restoreRopeUntangleProblem,
  selectRopeUntangleProblemById,
} from "@/games/rope-untangle/problem-selection";

const problemId = listRopeUntanglePoolProblemIds("3")[0]!;
const selected = selectRopeUntangleProblemById("3", problemId)!;

describe("selectRopeUntangleProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const problem = selectRopeUntangleProblemById("3", problemId);

    expect(problem).toEqual(
      toRopeUntanglePooledProblem(listRopeUntanglePoolEntries("3")[0]!),
    );
  });
});

describe("canSelectRopeUntangleProblemById", () => {
  const cases = [
    ["その難易度の問題 ID は引ける", "3", problemId, true],
    ["別の難易度の問題 ID は引けない", "4", problemId, false],
    ["問題集に無い ID は引けない", "3", "unknown", false],
  ] as const;

  test.each(cases)("%sと答えること", (_, difficulty, id, expected) => {
    const selectable = canSelectRopeUntangleProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});

describe("restoreRopeUntangleProblem", () => {
  test("identity から同じ問題を復元すること", () => {
    const restored = restoreRopeUntangleProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("問題集に無い identity は復元しないこと", () => {
    const restored = restoreRopeUntangleProblem({
      ...selected.identity,
      seed: "missing",
    });

    expect(restored).toBeNull();
  });
});
