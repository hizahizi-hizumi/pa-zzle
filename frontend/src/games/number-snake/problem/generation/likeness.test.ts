import { difficultyLevels } from "@/games/difficulty";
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
import {
  listNumberSnakeCellsByNumber,
  parseNumberSnakeBoard,
} from "@/games/number-snake/puzzle/board";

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
  function listAdopted(difficulty: NumberSnakeDifficulty) {
    return listNumberSnakePoolEntries(difficulty).map(
      ([candidateNumber, , encodedPath]) => ({
        candidateNumber,
        likeness: createNumberSnakeLikeness(
          decodeNumberSnakeProblem(encodedPath).board,
          decodeNumberSnakeAnswerPath(encodedPath),
        ),
      }),
    );
  }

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

  function createLikeness(
    answerRows: readonly string[],
    shownNumbers: readonly number[],
  ) {
    const { size, givens } = parseNumberSnakeBoard(answerRows);
    const answerPath = [...listNumberSnakeCellsByNumber(givens)]
      .toSorted(([left], [right]) => left - right)
      .map(([, cellIndex]) => cellIndex);
    return createNumberSnakeLikeness(
      {
        size,
        givens: givens.map((number) =>
          number !== null && shownNumbers.includes(number) ? number : null,
        ),
      },
      answerPath,
    );
  }

  const base = createLikeness(["1 2 3", "6 5 4", "7 8 9"], [1, 2, 4, 9]);
  const thresholdCases = [
    [
      "道のつながりの違いが2か所の",
      createLikeness(["1 2 3", "7 5 4", "6 8 9"], [1, 3, 5, 6, 9]),
      true,
    ],
    [
      "道のつながりの違いが3か所で、同じ数字の見える割合が半分に満たない",
      createLikeness(["1 2 3", "5 4 8", "6 7 9"], [1, 3, 4, 5, 9]),
      false,
    ],
    [
      "道のつながりの違いが3か所で、同じ数字の見える割合が半分の",
      createLikeness(["1 2 3", "5 4 8", "6 7 9"], [1, 3, 4, 9]),
      true,
    ],
    [
      "一辺の違う",
      createLikeness(
        ["1 2 3 4", "8 7 6 5", "9 10 11 12", "16 15 14 13"],
        [1, 2, 4, 16],
      ),
      false,
    ],
  ] as const;

  test.each(thresholdCases)(
    "%s問題が近いかを見分けること",
    (_, other, expected) => {
      const close = isCloseNumberSnakeProblem(base, other);

      expect(close).toBe(expected);
    },
  );

  const removedCandidates = difficultyLevels.flatMap(({ id: difficulty }) =>
    researchCases.pool[difficulty].closeCandidateNumbers.map(
      (candidateNumber) => ({ difficulty, candidateNumber }),
    ),
  );

  test.each(removedCandidates)(
    "レベル $difficulty で調査が近い問題として除いた候補 $candidateNumber を、先に採った問題と近いとすること",
    ({ difficulty, candidateNumber }) => {
      const likeness = likenessOf(difficulty, candidateNumber);

      const close = listAdopted(difficulty).some(
        (other) =>
          other.candidateNumber < candidateNumber &&
          isCloseNumberSnakeProblem(likeness, other.likeness),
      );

      expect(close).toBe(true);
    },
  );
});
