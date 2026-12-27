import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listMake24PoolProblemIds } from "@/games/make-24/problem/problem-pool";
import {
  canSelectMake24ProblemById,
  restoreMake24Problem,
  selectMake24ProblemById,
  selectMake24ProblemForDifficulty,
} from "@/games/make-24/problem-selection";

describe("selectMake24ProblemForDifficulty", () => {
  test("その難易度の問題集から問題を引くこと", () => {
    const selected = selectMake24ProblemForDifficulty("3", "seed");

    expect(listMake24PoolProblemIds("3")).toContain(
      createProblemId(selected.identity),
    );
  });
});

describe("restoreMake24Problem", () => {
  const selected = selectMake24ProblemForDifficulty("3", "restore-seed");

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreMake24Problem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreMake24Problem({
      ...selected.identity,
      generatorVersion: "0",
    });

    expect(restored).toBeNull();
  });
});

describe("selectMake24ProblemById", () => {
  const [problemId = ""] = listMake24PoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectMake24ProblemById("5", problemId);

    expect(selected && createProblemId(selected.identity)).toBe(problemId);
  });

  const unavailableCases = [
    ["別の難易度", "4", problemId],
    ["問題集に無い ID", "5", "unknown"],
  ] as const;

  test.each(unavailableCases)(
    "%s の問題 ID は引けないこと",
    (_, difficulty, id) => {
      const selectable = canSelectMake24ProblemById(difficulty, id);

      expect(selectable).toBe(false);
    },
  );
});
