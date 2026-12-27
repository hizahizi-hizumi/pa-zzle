import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listLoopPuzzlePoolProblemIds } from "@/games/loop-puzzle/problem/problem-pool";
import {
  canSelectLoopPuzzleProblemById,
  restoreLoopPuzzleProblem,
  selectLoopPuzzleProblemById,
  selectLoopPuzzleProblemForDifficulty,
} from "@/games/loop-puzzle/problem-selection";

describe("selectLoopPuzzleProblemForDifficulty", () => {
  const poolProblemIds = listLoopPuzzlePoolProblemIds("3");

  test("その難易度の問題集から問題を引くこと", () => {
    const selected = selectLoopPuzzleProblemForDifficulty("3", "seed");

    expect(poolProblemIds).toContain(createProblemId(selected.identity));
  });
});

describe("restoreLoopPuzzleProblem", () => {
  const selected = selectLoopPuzzleProblemForDifficulty("3", "restore-seed");

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreLoopPuzzleProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreLoopPuzzleProblem({
      ...selected.identity,
      generatorVersion: "0",
    });

    expect(restored).toBeNull();
  });
});

describe("selectLoopPuzzleProblemById", () => {
  const [problemId = ""] = listLoopPuzzlePoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectLoopPuzzleProblemById("5", problemId);

    expect(selected && createProblemId(selected.identity)).toBe(problemId);
  });

  test.each([
    ["別の難易度", "4", problemId],
    ["問題集に無い ID", "5", "unknown"],
  ] as const)("%s の問題 ID は引けないこと", (_, difficulty, id) => {
    const selectable = canSelectLoopPuzzleProblemById(difficulty, id);

    expect(selectable).toBe(false);
  });
});
