import {
  playLightUpByGuessing,
  playLightUpByPlacing,
} from "@/games/light-up/problem/generation/naive-solver";
import { createLightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";
import { createProblemSeededRandom } from "@/games/problem-seed";

// 答えは (0,0)・(2,2) の2つのカメラ。
const board = createLightUpReadingBoard(["..#", "#1.", "#.."]);

describe("playLightUpByPlacing", () => {
  test.each(["random", "greedy"] as const)(
    "%s で、行き詰まったら待ったで戻しながら解くこと",
    (policy) => {
      const result = playLightUpByPlacing(
        board,
        policy,
        createProblemSeededRandom(`naive-${policy}`),
        100,
      );

      expect(result.solved).toBe(true);
      expect(result.moveCount).toBeGreaterThanOrEqual(2);
    },
  );

  test("手数の上限に達したら解けていないと返すこと", () => {
    const result = playLightUpByPlacing(
      board,
      "random",
      createProblemSeededRandom("naive-budget"),
      0,
    );

    expect(result).toEqual({
      solved: false,
      moveCount: 0,
      undoCount: 0,
      solvedFirstTry: false,
    });
  });
});

describe("playLightUpByGuessing", () => {
  test("基本の読みで決まる盤面を、仮置きせずに解くこと", () => {
    const result = playLightUpByGuessing(
      createLightUpReadingBoard(["0.", ".."]),
      createProblemSeededRandom("guess-basic"),
      10,
    );

    expect(result).toEqual({
      solved: true,
      moveCount: 0,
      undoCount: 0,
      solvedFirstTry: true,
    });
  });

  test("基本の読みで止まる盤面を、仮置きと戻しで解くこと", () => {
    const result = playLightUpByGuessing(
      createLightUpReadingBoard(["...", ".#.", "..."]),
      createProblemSeededRandom("guess-trial"),
      20,
    );

    expect(result.solved).toBe(true);
  });
});
