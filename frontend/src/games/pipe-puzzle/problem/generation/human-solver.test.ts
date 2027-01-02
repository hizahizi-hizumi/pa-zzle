import { solvePipePuzzleAsHuman } from "@/games/pipe-puzzle/problem/generation/human-solver";
import {
  decodePipePuzzleBoard,
  listPipePuzzlePoolEntries,
} from "@/games/pipe-puzzle/problem/problem-pool";

describe("solvePipePuzzleAsHuman", () => {
  const deepBoards = (["4", "5"] as const).map(
    (level) =>
      [
        level,
        decodePipePuzzleBoard(listPipePuzzlePoolEntries(level)[0]![1]),
      ] as const,
  );

  test.each(deepBoards)(
    "レベル %s の盤で、仮に向けた先を1段までしか追わなければ、途中で止まること",
    (_, board) => {
      const solve = solvePipePuzzleAsHuman(board, { maximumTrialStepCount: 1 });

      expect(solve.status).toBe("stuck");
    },
  );

  test("全部をつなぐ向きの無い盤は、矛盾とすること", () => {
    const solve = solvePipePuzzleAsHuman(decodePipePuzzleBoard("ee/ee"));

    expect(solve.status).toBe("contradiction");
  });
});
