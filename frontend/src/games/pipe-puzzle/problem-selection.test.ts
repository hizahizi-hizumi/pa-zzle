import {
  listPipePuzzlePoolEntries,
  listPipePuzzlePoolProblemIds,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";
import {
  canSelectPipePuzzleProblemById,
  restorePipePuzzleProblem,
  selectPipePuzzleProblemById,
} from "@/games/pipe-puzzle/problem-selection";

const problemId = listPipePuzzlePoolProblemIds("3")[0]!;
const selected = selectPipePuzzleProblemById("3", problemId)!;

describe("selectPipePuzzleProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const problem = selectPipePuzzleProblemById("3", problemId);

    expect(problem).toEqual(
      toPipePuzzlePooledProblem(listPipePuzzlePoolEntries("3")[0]!, "3"),
    );
  });
});

describe("canSelectPipePuzzleProblemById", () => {
  const cases = [
    ["その難易度の問題 ID は引ける", "3", problemId, true],
    ["別の難易度の問題 ID は引けない", "4", problemId, false],
    ["問題集に無い ID は引けない", "3", "unknown", false],
  ] as const;

  test.each(cases)("%sと答えること", (_, difficulty, id, expected) => {
    const selectable = canSelectPipePuzzleProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});

describe("restorePipePuzzleProblem", () => {
  test("identity から同じ問題を復元すること", () => {
    const restored = restorePipePuzzleProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("問題集に無い identity は復元しないこと", () => {
    const restored = restorePipePuzzleProblem({
      ...selected.identity,
      seed: "missing",
    });

    expect(restored).toBeNull();
  });
});
