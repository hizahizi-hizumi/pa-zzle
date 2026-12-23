import { countLoopPuzzleLoops } from "@/games/loop-puzzle/problem/generation/loop-counter";
import { generateLoopPuzzleProblem } from "@/games/loop-puzzle/problem/generator";
import {
  LOOP_PUZZLE_GENERATOR_VERSION,
  type LoopPuzzleGenerationConditions,
  type LoopPuzzleProblemIdentity,
} from "@/games/loop-puzzle/problem/problem";

function identityOf(
  seed: string,
  conditions: Partial<LoopPuzzleGenerationConditions> = {},
): LoopPuzzleProblemIdentity {
  return {
    generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
    seed,
    conditions: {
      columns: 6,
      rows: 7,
      enclosedRatio: 0.55,
      clueRemovalCheck: "loop",
      clueRatio: 0.42,
      ...conditions,
    },
  };
}

describe("generateLoopPuzzleProblem", () => {
  test("同じ identity から同じ問題を作ること", () => {
    const first = generateLoopPuzzleProblem(identityOf("1"));
    const second = generateLoopPuzzleProblem(identityOf("1"));

    expect(second).toEqual(first);
  });

  test("決めた広さで、答えが1つの問題を作ること", () => {
    const result = generateLoopPuzzleProblem(identityOf("2"));
    const board = result.status === "generated" ? result.problem.board : null;
    const solutionCount = board && countLoopPuzzleLoops(board).solutionCount;

    expect(board).toMatchObject({ columns: 6, rows: 7 });
    expect(solutionCount).toBe(1);
  });

  test("数字を、残す目安の割合まで減らすこと", () => {
    const clueCounts = ([0.42, 0.55] as const).map(
      function countClues(clueRatio) {
        const result = generateLoopPuzzleProblem(
          identityOf("3", { clueRatio, clueRemovalCheck: "four-steps" }),
        );
        return result.status === "generated"
          ? result.problem.board.clues.filter((clue) => clue !== null).length
          : 0;
      },
    );

    expect(clueCounts).toEqual([18, 24]);
  });

  test("数字を全部付けても確かめ方の読みで解けない候補を除くこと", () => {
    const results = Array.from({ length: 30 }, (_, index) =>
      generateLoopPuzzleProblem(
        identityOf(String(index), {
          columns: 5,
          rows: 6,
          clueRemovalCheck: "clue-and-dot",
        }),
      ),
    );
    const rejected = results.filter(({ status }) => status === "rejected");

    expect(rejected.length).toBeGreaterThan(0);
    expect(rejected[0]).toEqual({
      status: "rejected",
      reason: "unsolvable-with-all-clues",
    });
  });

  test("版の違う identity を拒むこと", () => {
    const act = () =>
      generateLoopPuzzleProblem({
        ...identityOf("4"),
        generatorVersion: "0" as typeof LOOP_PUZZLE_GENERATOR_VERSION,
      });

    expect(act).toThrow();
  });
});
