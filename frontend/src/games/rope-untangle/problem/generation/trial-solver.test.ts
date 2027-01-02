import { createProblemSeededRandom } from "@/games/problem-seed";
import { createNaiveRopeSolver } from "@/games/rope-untangle/problem/generation/naive-solver";
import { createRopeStateSpace } from "@/games/rope-untangle/problem/generation/rope-state-space";
import { calculateTrialSolvedShare } from "@/games/rope-untangle/problem/generation/trial-solver";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

describe("calculateTrialSolvedShare", () => {
  const { board, ropes } = parseRopeUntangleArrangement(
    "13:1c-24-03-6b-59-8a:ab",
  );
  const space = createRopeStateSpace(board, ropes);
  const minimumMoveCount = 6;

  test("最短手数より少ない手数では、解けないと答えること", () => {
    const share = calculateTrialSolvedShare(space, 2, minimumMoveCount - 1);

    expect(share).toBe(0);
  });

  describe("同じ人の模型に何度も解かせた場合", () => {
    const attemptCount = 2_000;
    let solvedCount: number;

    beforeAll(() => {
      const solve = createNaiveRopeSolver(space);
      const random = createProblemSeededRandom("seed");
      solvedCount = Array.from({ length: attemptCount }, () =>
        solve(
          { kind: "lookahead", moveCount: 2 },
          minimumMoveCount * 2,
          random,
        ),
      ).filter(({ solved }) => solved).length;
    });

    test("解けた割合に近いこと", () => {
      const share = calculateTrialSolvedShare(space, 2, minimumMoveCount * 2);

      expect(share).toBeGreaterThan(0.1);
      expect(share).toBeLessThan(0.9);
      expect(share).toBeCloseTo(solvedCount / attemptCount, 1);
    });
  });
});
