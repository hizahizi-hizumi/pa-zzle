import { generateTentsProblem } from "@/games/tents/problem/generator";
import {
  TENTS_GENERATOR_VERSION,
  type TentsGenerationConditions,
  type TentsProblemIdentity,
  tentsTreePlacements,
} from "@/games/tents/problem/problem";
import { listTentsAdjacentIndices } from "@/games/tents/puzzle/board";
import { isTentsSolved } from "@/games/tents/puzzle/rules";

function identityOf(
  conditions: Partial<TentsGenerationConditions>,
): TentsProblemIdentity {
  return {
    generatorVersion: TENTS_GENERATOR_VERSION,
    seed: "20000001",
    conditions: {
      size: 8,
      treeCount: 12,
      treePlacement: "random",
      ...conditions,
    },
  };
}

describe("generateTentsProblem", () => {
  test("同じ identity から同じ問題を作ること", () => {
    const identity = identityOf({});

    const results = [1, 2].map(() => generateTentsProblem(identity));

    expect(results[1]).toEqual(results[0]);
  });

  test.each(tentsTreePlacements)(
    "木の付け方が %s でも、指定した本数の木を、添えた答えで解ける盤面に置くこと",
    (treePlacement) => {
      const result = generateTentsProblem(identityOf({ treePlacement }));

      const { squares = [], ...board } =
        result.status === "generated" ? result.problem.board : {};
      const treeCount = squares.filter((square) => square === "tree").length;

      expect(board).toMatchObject({ size: 8 });
      expect(treeCount).toBe(12);
      expect(
        result.status === "generated" &&
          isTentsSolved(result.problem.board, result.solution),
      ).toBe(true);
    },
  );

  test("shared では apart より多くのテントに接する木を付けること", () => {
    const touchCounts = (["shared", "apart"] as const).map((treePlacement) => {
      const result = generateTentsProblem(identityOf({ treePlacement }));
      if (result.status !== "generated") {
        return 0;
      }
      const { problem, solution } = result;
      return problem.board.squares.reduce(
        (count, square, cellIndex) =>
          square === "tree"
            ? count +
              listTentsAdjacentIndices(problem.board.size, cellIndex).filter(
                (near) => solution[near] === "tent",
              ).length
            : count,
        0,
      );
    });

    expect(touchCounts[0]).toBeGreaterThan(touchCounts[1] ?? 0);
  });

  test("テントを置ききれない条件の候補を除くこと", () => {
    const result = generateTentsProblem(identityOf({ size: 6, treeCount: 10 }));

    expect(result).toEqual({ status: "rejected", reason: "unplaceable" });
  });

  test("版の違う identity を拒むこと", () => {
    const act = () =>
      generateTentsProblem({
        ...identityOf({}),
        generatorVersion: "0" as typeof TENTS_GENERATOR_VERSION,
      });

    expect(act).toThrow();
  });
});
