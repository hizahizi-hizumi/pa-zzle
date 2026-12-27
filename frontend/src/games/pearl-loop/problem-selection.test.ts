import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listPearlLoopPoolProblemIds } from "@/games/pearl-loop/problem/problem-pool";
import {
  canSelectPearlLoopProblemById,
  restorePearlLoopProblem,
  selectPearlLoopProblemById,
  selectPearlLoopProblemForDifficulty,
} from "@/games/pearl-loop/problem-selection";

describe("selectPearlLoopProblemForDifficulty", () => {
  const poolProblemIds = listPearlLoopPoolProblemIds("3");

  test("その難易度の問題集から問題を引くこと", () => {
    const selected = selectPearlLoopProblemForDifficulty("3", "seed");

    expect(poolProblemIds).toContain(createProblemId(selected.identity));
  });
});

describe("restorePearlLoopProblem", () => {
  const selected = selectPearlLoopProblemForDifficulty("3", "restore-seed");

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restorePearlLoopProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restorePearlLoopProblem({
      ...selected.identity,
      generatorVersion: "0",
    });

    expect(restored).toBeNull();
  });
});

describe("selectPearlLoopProblemById", () => {
  const [problemId = ""] = listPearlLoopPoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectPearlLoopProblemById("5", problemId);

    expect(selected && createProblemId(selected.identity)).toBe(problemId);
  });

  test.each([
    ["別の難易度", "4", problemId],
    ["問題集に無い ID", "5", "unknown"],
  ] as const)("%s の問題 ID は引けないこと", (_, difficulty, id) => {
    const selectable = canSelectPearlLoopProblemById(difficulty, id);

    expect(selectable).toBe(false);
  });
});
