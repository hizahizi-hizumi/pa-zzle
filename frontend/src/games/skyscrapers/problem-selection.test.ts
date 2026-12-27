import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listSkyscrapersPoolProblemIds } from "@/games/skyscrapers/problem/problem-pool";
import {
  canSelectSkyscrapersProblemById,
  restoreSkyscrapersProblem,
  selectSkyscrapersProblemById,
  selectSkyscrapersProblemForDifficulty,
} from "@/games/skyscrapers/problem-selection";

describe("selectSkyscrapersProblemForDifficulty", () => {
  test("その難易度の問題集から問題を引くこと", () => {
    const { identity } = selectSkyscrapersProblemForDifficulty("3", "seed");

    expect(listSkyscrapersPoolProblemIds("3")).toContain(
      createProblemId(identity),
    );
  });
});

describe("restoreSkyscrapersProblem", () => {
  const selected = selectSkyscrapersProblemForDifficulty("3", "restore-seed");

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreSkyscrapersProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreSkyscrapersProblem({
      ...selected.identity,
      generatorVersion: "0",
    });

    expect(restored).toBeNull();
  });
});

describe("selectSkyscrapersProblemById", () => {
  const problemId = listSkyscrapersPoolProblemIds("5")[0]!;

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectSkyscrapersProblemById("5", problemId);

    expect(selected?.problem.board.size).toBe(7);
  });

  const unavailableCases = [
    ["別の難易度", "4", problemId],
    ["問題集に無い ID", "5", "unknown"],
  ] as const;

  test.each(unavailableCases)(
    "%s の問題 ID は引けないこと",
    (_, difficulty, id) => {
      const selectable = canSelectSkyscrapersProblemById(difficulty, id);

      expect(selectable).toBe(false);
    },
  );
});
