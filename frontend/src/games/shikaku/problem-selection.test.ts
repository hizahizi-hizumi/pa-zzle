import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listShikakuPoolProblemIds } from "@/games/shikaku/problem/problem-pool";
import {
  canSelectShikakuProblemById,
  restoreShikakuProblem,
  selectShikakuProblemById,
  selectShikakuProblemForDifficulty,
} from "@/games/shikaku/problem-selection";

describe("selectShikakuProblemForDifficulty", () => {
  const difficulty = "3";

  test("その難易度の問題集から問題を引くこと", () => {
    const selected = selectShikakuProblemForDifficulty(difficulty, "seed");

    expect(listShikakuPoolProblemIds(difficulty)).toContain(
      createProblemId(selected.identity),
    );
  });
});

describe("restoreShikakuProblem", () => {
  const selected = selectShikakuProblemForDifficulty("3", "restore-seed");
  const olderIdentity = { ...selected.identity, generatorVersion: "0" };

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreShikakuProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreShikakuProblem(olderIdentity);

    expect(restored).toBeNull();
  });
});

describe("selectShikakuProblemById", () => {
  const [problemId = ""] = listShikakuPoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectShikakuProblemById("5", problemId);

    expect(selected && createProblemId(selected.identity)).toBe(problemId);
  });
});

describe("canSelectShikakuProblemById", () => {
  const [problemId = ""] = listShikakuPoolProblemIds("5");
  const cases = [
    ["その難易度の", "5", problemId, true],
    ["別の難易度の", "4", problemId, false],
    ["問題集に無い", "5", "unknown", false],
  ] as const;

  test.each(cases)(
    "%s 問題 ID を引けるか判定すること",
    (_, difficulty, id, expected) => {
      const selectable = canSelectShikakuProblemById(difficulty, id);

      expect(selectable).toBe(expected);
    },
  );
});
