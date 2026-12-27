import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listTentsPoolProblemIds } from "@/games/tents/problem/problem-pool";
import {
  canSelectTentsProblemById,
  restoreTentsProblem,
  selectTentsProblemById,
  selectTentsProblemForDifficulty,
} from "@/games/tents/problem-selection";
import { isTentsSolved } from "@/games/tents/puzzle/rules";

describe("selectTentsProblemForDifficulty", () => {
  const difficulty = "3";
  const poolProblemIds = new Set(listTentsPoolProblemIds(difficulty));

  test("その難易度の問題集から、まだ何も置いていない問題を引くこと", () => {
    const selected = selectTentsProblemForDifficulty(difficulty, "seed");

    expect(poolProblemIds.has(createProblemId(selected.identity))).toBe(true);
    expect(
      isTentsSolved(
        selected.problem.board,
        selected.problem.board.squares.map(() => null),
      ),
    ).toBe(false);
  });
});

describe("restoreTentsProblem", () => {
  const selected = selectTentsProblemForDifficulty("3", "restore-seed");
  const olderIdentity = {
    ...selected.identity,
    generatorVersion: "0",
  };

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreTentsProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreTentsProblem(olderIdentity);

    expect(restored).toBeNull();
  });
});

describe("selectTentsProblemById", () => {
  const [problemId] = listTentsPoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectTentsProblemById("5", problemId ?? "");

    expect(selected?.problem.board.size).toBe(10);
  });

  test("問題集に無い ID には null を返すこと", () => {
    const selected = selectTentsProblemById("5", "unknown");

    expect(selected).toBeNull();
  });
});

describe("canSelectTentsProblemById", () => {
  const [problemId = ""] = listTentsPoolProblemIds("5");
  const cases = [
    ["その難易度の問題", "5", problemId, true],
    ["別の難易度の問題", "4", problemId, false],
    ["問題集に無い", "5", "unknown", false],
  ] as const;

  test.each(cases)(
    "%s ID を引けるかを返すこと",
    (_, difficulty, id, expected) => {
      const selectable = canSelectTentsProblemById(difficulty, id);

      expect(selectable).toBe(expected);
    },
  );
});
