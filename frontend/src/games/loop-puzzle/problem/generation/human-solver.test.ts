import {
  closeLoopPuzzleReading,
  LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  type LoopPuzzleStall,
  patternReadings,
  solveUniqueLoopPuzzle,
  traceLoopPuzzleHumanSolve,
} from "@/games/loop-puzzle/problem/generation/human-solver";
import { parseLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import researchCases from "@/games/loop-puzzle/problem/generation/research-difficulty-cases.json";

const patternSkill = {
  readings: patternReadings,
  lookaheadDepth: LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
};

function formatStall({
  kind,
  depth,
  reach,
  decidedCount,
  refutationCount,
  undecidedCount,
}: LoopPuzzleStall): string {
  return [
    kind,
    depth,
    reach,
    decidedCount,
    refutationCount,
    undecidedCount,
  ].join(":");
}

describe("traceLoopPuzzleHumanSolve", () => {
  test.each(researchCases.cases)(
    "調査の読むモデルと同じ手詰まりの記録になること（$source）",
    ({ rows, stalls, basicRoundCount }) => {
      const trace = traceLoopPuzzleHumanSolve(
        parseLoopPuzzleReadingBoard(rows),
        patternSkill,
      );

      expect(trace.status).toBe("solved");
      expect(trace.stalls.map(formatStall)).toEqual(stalls);
      expect(trace.basicRoundCount).toBe(basicRoundCount);
    },
  );
});

describe("closeLoopPuzzleReading", () => {
  test("要る読みが足りなければ、止まった所を返すこと", () => {
    const [lookaheadCase] = researchCases.cases.filter(
      ({ level }) => level === "5",
    );
    const board = parseLoopPuzzleReadingBoard(lookaheadCase?.rows ?? []);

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
