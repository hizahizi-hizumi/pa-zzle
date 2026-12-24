import { decodeNumberSnakeProblem } from "@/games/number-snake/problem/encoded-path";
import { countNumberSnakeAnswers } from "@/games/number-snake/problem/generation/exact-solver";
import researchCases from "@/games/number-snake/problem/generation/research-difficulty-cases.json";
import { parseNumberSnakeBoard } from "@/games/number-snake/puzzle/board";

describe("countNumberSnakeAnswers", () => {
  test.each(researchCases.answerCounts)(
    "調査と同じ答えの数を、同じ数の局面で数えること（$encodedPath）",
    ({ encodedPath, answerCount, nodeCount }) => {
      const count = countNumberSnakeAnswers(
        decodeNumberSnakeProblem(encodedPath).board,
        { answerLimit: researchCases.answerCountLimit, nodeLimit: 1_000_000 },
      );

      expect(count).toEqual({ answerCount, nodeCount, completed: true });
    },
  );

  const openBoard = parseNumberSnakeBoard(["1 . .", ". . .", ". . 9"]);
  const limitCases = [
    [
      "答えの数の上限で数え終える",
      { answerLimit: 2, nodeLimit: 1_000 },
      { answerCount: 2, completed: true },
    ],
    [
      "局面の数の上限で打ち切ったことを返す",
      { answerLimit: 2, nodeLimit: 1 },
      { completed: false, nodeCount: 1 },
    ],
  ] as const;

  test.each(limitCases)("%sこと", (_, limits, expected) => {
    const count = countNumberSnakeAnswers(openBoard, limits);

    expect(count).toMatchObject(expected);
  });
});
