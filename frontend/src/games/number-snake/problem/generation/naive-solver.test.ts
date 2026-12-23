import { decodeNumberSnakeProblem } from "@/games/number-snake/problem/encoded-path";
import {
  playNumberSnakeByTrial,
  playNumberSnakeInOrder,
} from "@/games/number-snake/problem/generation/naive-solver";
import researchCases from "@/games/number-snake/problem/generation/research-difficulty-cases.json";
import { createProblemSeededRandom } from "@/games/problem-seed";

function findBoard(outcome: string) {
  const found = researchCases.cases.find((entry) => entry.outcome === outcome);
  if (!found) {
    throw new Error(`Missing research case: ${outcome}`);
  }
  return decodeNumberSnakeProblem(found.encodedPath).board;
}

describe("playNumberSnakeInOrder", () => {
  const board = findBoard("level-1");

  test("戻す数に上限が無ければ、戻しながら最後まで置けること", () => {
    const play = playNumberSnakeInOrder(
      board,
      createProblemSeededRandom("in-order"),
      Number.POSITIVE_INFINITY,
    );

    expect(play.solved).toBe(true);
  });

  test("戻した数が上限に届いたら諦めること", () => {
    const play = playNumberSnakeInOrder(
      findBoard("level-5"),
      createProblemSeededRandom("in-order"),
      5,
    );

    expect(play).toEqual({ solved: false, undoneNumberCount: 5 });
  });
});

describe("playNumberSnakeByTrial", () => {
  const cases = [
    [
      "数字の読みとマスの読みだけで解ける盤面は、試さずに解く",
      "level-2",
      false,
    ],
    ["仮置きの要る盤面は、外しながら解く", "level-5", true],
  ] as const;

  test.each(cases)("%sこと", (_, outcome, triedWrongly) => {
    const play = playNumberSnakeByTrial(
      findBoard(outcome),
      createProblemSeededRandom("trial"),
      Number.POSITIVE_INFINITY,
    );

    expect(play.solved).toBe(true);
    expect(play.wrongTrialCount > 0).toBe(triedWrongly);
  });
});
