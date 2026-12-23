import {
  getNumberSnakeCandidateConditions,
  type NumberSnakeDifficulty,
} from "@/games/number-snake/difficulty";
import {
  decodeNumberSnakeAnswerPath,
  decodeNumberSnakeProblem,
} from "@/games/number-snake/problem/encoded-path";
import {
  createNumberSnakeLikeness,
  createNumberSnakeSymmetryKey,
  isCloseNumberSnakeProblem,
} from "@/games/number-snake/problem/generation/likeness";
import researchCases from "@/games/number-snake/problem/generation/research-difficulty-cases.json";
import { generateNumberSnakeProblem } from "@/games/number-snake/problem/generator";
import { NUMBER_SNAKE_GENERATOR_VERSION } from "@/games/number-snake/problem/problem";
import { listNumberSnakePoolEntries } from "@/games/number-snake/problem/problem-pool";
import { parseNumberSnakeBoard } from "@/games/number-snake/puzzle/board";

describe("createNumberSnakeSymmetryKey", () => {
  const key = createNumberSnakeSymmetryKey(
    parseNumberSnakeBoard(["1 . 4", ". . .", "9 . 6"]),
  );
  const cases = [
    ["左右に裏返した", ["4 . 1", ". . .", "6 . 9"], true],
    ["回転した", ["9 . 1", ". . .", "6 . 4"], true],
    ["番号の並びを逆にした", ["9 . 6", ". . .", "1 . 4"], true],
    ["見えている数字の1つ違う", ["1 . 4", ". . .", "9 . 7"], false],
  ] as const;

  test.each(cases)("%s盤面が同じ問題かを見分けること", (_, rows, same) => {
    const otherKey = createNumberSnakeSymmetryKey(parseNumberSnakeBoard(rows));

    expect(otherKey === key).toBe(same);
  });
});

describe("isCloseNumberSnakeProblem", () => {
  const adopted = listNumberSnakePoolEntries("1").map(
    ([candidateNumber, , encodedPath]) => ({
      candidateNumber,
      likeness: createNumberSnakeLikeness(
        decodeNumberSnakeProblem(encodedPath).board,
        decodeNumberSnakeAnswerPath(encodedPath),
      ),
    }),
  );

  function likenessOf(
    difficulty: NumberSnakeDifficulty,
    candidateNumber: number,
  ) {
    const { hidingConditionIndex: _, ...conditions } =
      getNumberSnakeCandidateConditions(difficulty, candidateNumber);
    const { problem, answerPath } = generateNumberSnakeProblem({
      generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
      seed: String(candidateNumber),
      conditions,
    });
    return createNumberSnakeLikeness(problem.board, answerPath);
  }

  test.each(researchCases.pool["1"].closeCandidateNumbers)(
    "調査が近い問題として除いた候補 %i を、先に採った問題と近いとすること",
    (candidateNumber) => {
      const likeness = likenessOf("1", candidateNumber);

      const close = adopted.some(
        (other) =>
          other.candidateNumber < candidateNumber &&
          isCloseNumberSnakeProblem(likeness, other.likeness),
      );

      expect(close).toBe(true);
    },
  );
});
