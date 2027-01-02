import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  createNaiveRopeSolver,
  type NaiveRopeStrategy,
} from "@/games/rope-untangle/problem/generation/naive-solver";
import { createRopeStateSpace } from "@/games/rope-untangle/problem/generation/rope-state-space";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

const threeMoveBoard = "13:1c-24-03-6b-59-8a:ab";

function createSolver(text: string) {
  const { board, ropes } = parseRopeUntangleArrangement(text);
  return createNaiveRopeSolver(createRopeStateSpace(board, ropes));
}

describe("createNaiveRopeSolver", () => {
  const strategies: readonly NaiveRopeStrategy[] = [
    { kind: "random" },
    { kind: "untangling" },
    { kind: "lookahead", moveCount: 1 },
    { kind: "lookahead", moveCount: 2 },
    { kind: "lookahead", moveCount: 3 },
  ];

  test.each(strategies)("同じ乱数なら、同じ結果になること: %o", (strategy) => {
    const attempts = [1, 2].map(() =>
      createSolver(threeMoveBoard)(
        strategy,
        18,
        createProblemSeededRandom("seed"),
      ),
    );

    expect(attempts[1]).toEqual(attempts[0]);
  });

  test("重なりが減る手があれば、それを選んで1手でほどくこと", () => {
    const solve = createSolver("10:05-27-34:");

    const attempt = solve(
      { kind: "lookahead", moveCount: 1 },
      3,
      createProblemSeededRandom("seed"),
    );

    expect(attempt).toEqual({ solved: true, moveCount: 1 });
  });

  describe("重なりを減らすまでに3手かかる盤の場合", () => {
    const solve = createSolver(threeMoveBoard);
    const attemptCount = 20;

    function countSolved(moveCount: 1 | 3): number {
      const random = createProblemSeededRandom("seed");
      return Array.from({ length: attemptCount }, () =>
        solve({ kind: "lookahead", moveCount }, 12, random),
      ).filter(({ solved }) => solved).length;
    }

    test("3手先を試す人のほうが、1手先だけを見る人より多く解けること", () => {
      const solvedCounts = [countSolved(1), countSolved(3)];

      expect(solvedCounts[1]).toBeGreaterThan(solvedCounts[0]!);
    });
  });
});
