import { countLoopPuzzleLoops } from "@/games/loop-puzzle/problem/generation/loop-counter";
import researchCases from "@/games/loop-puzzle/problem/generation/research-supply-cases.json";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import { countLoopPuzzleEdges } from "@/games/loop-puzzle/puzzle/grid";
import { isLoopPuzzleSolved } from "@/games/loop-puzzle/puzzle/rules";
import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";

/** 線を引く辺の組をすべて試し、プレイ側の判定を通るものを数える。 */
function countByTryingAll(rows: readonly string[]): number {
  const board = parseLoopPuzzleBoard(rows);
  const edgeCount = countLoopPuzzleEdges(board);
  let count = 0;
  for (let lines = 0; lines < 1 << edgeCount; lines += 1) {
    const edgeStates: LoopPuzzleEdgeStates = Array.from(
      { length: edgeCount },
      (_, edge) => ((lines >> edge) & 1 ? "line" : null),
    );
    count += isLoopPuzzleSolved(board, edgeStates) ? 1 : 0;
  }
  return count;
}

describe("countLoopPuzzleLoops", () => {
  test.each([...researchCases.cases, ...researchCases.counts])(
    "調査で数えた答えの数と一致すること（$rows）",
    ({ rows, solutionCount }) => {
      const result = countLoopPuzzleLoops(parseLoopPuzzleBoard(rows));

      expect(result.solutionCount).toBe(solutionCount);
    },
  );

  test("無作為の小さな盤面で、線の引き方をすべて試した数と一致すること", () => {
    const random = createProblemSeededRandom("loop-puzzle:loop-counter");
    const boards = Array.from({ length: 24 }, () =>
      Array.from({ length: 2 }, () =>
        Array.from({ length: 2 }, () =>
          pickProblemValue([".", ".", "0", "1", "2", "3"], random),
        ).join(""),
      ),
    );
    const expected = boards.map((rows) => Math.min(countByTryingAll(rows), 2));

    const counts = boards.map(
      (rows) => countLoopPuzzleLoops(parseLoopPuzzleBoard(rows)).solutionCount,
    );

    expect(counts).toEqual(expected);
    expect(new Set(counts)).toEqual(new Set([0, 1, 2]));
  });

  test("状態を 32bit に収められない広さを拒否すること", () => {
    const act = () =>
      countLoopPuzzleLoops(parseLoopPuzzleBoard([".".repeat(9)]));

    expect(act).toThrow(RangeError);
  });
});
