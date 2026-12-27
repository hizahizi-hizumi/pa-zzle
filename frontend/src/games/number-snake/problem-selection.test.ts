import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import { listNumberSnakePoolProblemIds } from "@/games/number-snake/problem/problem-pool";
import {
  canSelectNumberSnakeProblemById,
  restoreNumberSnakeProblem,
  selectNumberSnakeProblemById,
  selectNumberSnakeProblemForDifficulty,
} from "@/games/number-snake/problem-selection";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("selectNumberSnakeProblemForDifficulty", () => {
  const cases = difficulties.map(
    (difficulty) =>
      [difficulty, listNumberSnakePoolProblemIds(difficulty)] as const,
  );

  test.each(cases)(
    "難易度 %s の問題集から問題を引くこと",
    (difficulty, problemIds) => {
      const { identity } = selectNumberSnakeProblemForDifficulty(
        difficulty,
        "seed",
      );

      expect(problemIds).toContain(createProblemId(identity));
    },
  );
});

describe("restoreNumberSnakeProblem", () => {
  const selected = selectNumberSnakeProblemForDifficulty("3", "restore-seed");

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreNumberSnakeProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  const missingCases = [
    ["版の違う", { ...selected.identity, generatorVersion: "0" }],
    ["問題集に無い候補番号の", { ...selected.identity, seed: "999999" }],
  ] as const;

  test.each(missingCases)("%s identity は復元しないこと", (_, identity) => {
    const restored = restoreNumberSnakeProblem(identity);

    expect(restored).toBeNull();
  });
});

describe("selectNumberSnakeProblemById", () => {
  const [problemId = ""] = listNumberSnakePoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectNumberSnakeProblemById("5", problemId);

    expect(selected?.problem.board.size).toBe(8);
  });

  const unavailableCases = [
    ["別の難易度", "4", problemId],
    ["問題集に無い ID", "5", "unknown"],
  ] as const;

  test.each(unavailableCases)(
    "%s の問題 ID は引けないこと",
    (_, difficulty, id) => {
      const selectable = canSelectNumberSnakeProblemById(difficulty, id);

      expect(selectable).toBe(false);
    },
  );
});
