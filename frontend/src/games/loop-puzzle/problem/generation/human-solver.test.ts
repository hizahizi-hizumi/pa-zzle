import {
  closeLoopPuzzleReading,
  LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  patternReadings,
  solveUniqueLoopPuzzle,
} from "@/games/loop-puzzle/problem/generation/human-solver";
import { parseLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import researchCases from "@/games/loop-puzzle/problem/generation/research-difficulty-cases.json";

const patternSkill = {
  readings: patternReadings,
  lookaheadDepth: LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
};

describe("closeLoopPuzzleReading", () => {
  const lookaheadCase = researchCases.cases.find(({ level }) => level === "5");
  const board = parseLoopPuzzleReadingBoard(lookaheadCase?.rows ?? []);

  test("要る読みが足りなければ、止まった所を返すこと", () => {
    const { status } = closeLoopPuzzleReading(board, {
      ...patternSkill,
      lookaheadDepth: 0,
    });

    expect(status).toBe("stuck");
  });
});

describe("solveUniqueLoopPuzzle", () => {
  test.each([
    ["数字の無い", ["...", "...", "..."]],
    // つないでも輪になる1本が、ほかの答えでは × になる。
    ["輪の閉じ方が2つある", ["3.3", "...", "3.3"]],
    ["答えの無い", ["00", "00"]],
  ])("%s 盤面を、答えが1つの盤面とみなさないこと", (_, rows) => {
    const solution = solveUniqueLoopPuzzle(
      parseLoopPuzzleReadingBoard(rows),
      patternSkill,
    );

    expect(solution).toBeNull();
  });
});
