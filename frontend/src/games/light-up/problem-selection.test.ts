import { difficultyLevels } from "@/games/difficulty";
import { listLightUpPoolProblemIds } from "@/games/light-up/problem/problem-pool";
import {
  canSelectLightUpProblemById,
  restoreLightUpProblem,
  selectLightUpProblemById,
  selectLightUpProblemForDifficulty,
} from "@/games/light-up/problem-selection";
import { isLightUpSolved } from "@/games/light-up/puzzle/rules";
import { createProblemId } from "@/games/problem-id";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("selectLightUpProblemForDifficulty", () => {
  test.each(difficulties)(
    "難易度 %s の問題集から、まだ何も置いていない問題を引くこと",
    (difficulty) => {
      const selected = selectLightUpProblemForDifficulty(difficulty, "seed");

      expect(
        listLightUpPoolProblemIds(difficulty).includes(
          createProblemId(selected.identity),
        ),
      ).toBe(true);
      expect(
        isLightUpSolved(
          selected.problem.board,
          selected.problem.board.squares.map(() => null),
        ),
      ).toBe(false);
    },
  );
});

describe("restoreLightUpProblem", () => {
  const selected = selectLightUpProblemForDifficulty("3", "restore-seed");
  const olderIdentity = {
    ...selected.identity,
    generatorVersion: "0",
  };

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreLightUpProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreLightUpProblem(olderIdentity);

    expect(restored).toBeNull();
  });
});

describe("selectLightUpProblemById", () => {
  const [problemId] = listLightUpPoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectLightUpProblemById("5", problemId ?? "");

    expect(selected?.problem.board.size).toBe(10);
  });

  const unavailableCases = [
    ["別の難易度", "4", problemId ?? ""],
    ["問題集に無い ID", "5", "unknown"],
  ] as const;

  test.each(unavailableCases)(
    "%s の問題 ID は引けないこと",
    (_, difficulty, id) => {
      const selectable = canSelectLightUpProblemById(difficulty, id);

      expect(selectable).toBe(false);
    },
  );
});
