import { listExactTangramSolutions } from "@/games/tangram/problem/generation/exact-solver";
import { listTangramSolutions } from "@/games/tangram/problem/generation/solutions";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import { isTangramSolved } from "@/games/tangram/puzzle/rules";

describe("listExactTangramSolutions", () => {
  const boards = [
    ["cat", solvedBoards.cat.board],
    ["bat", solvedBoards.bat.board],
  ] as const;

  test.each(boards)(
    "%s の埋め方を、どれもクリアになる置き方で、読みの探索と同じ数だけ返すこと",
    (_, board) => {
      const solutions = listExactTangramSolutions(board);

      expect(
        solutions.every((solution) => isTangramSolved(board, solution)),
      ).toBe(true);
      expect(solutions).toHaveLength(
        listTangramSolutions(board.outline).length,
      );
    },
  );
});
