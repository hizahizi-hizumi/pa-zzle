import { countFleetPuzzleSolutions } from "@/games/fleet-puzzle/problem/generation/exact-solver";
import { traceFleetPuzzleHumanSolve } from "@/games/fleet-puzzle/problem/generation/human-solver";
import { createFleetPuzzleReadingBoard } from "@/games/fleet-puzzle/problem/generation/reading-board";
import { generateFleetPuzzleProblem } from "@/games/fleet-puzzle/problem/generator";
import {
  FLEET_PUZZLE_GENERATOR_VERSION,
  type FleetPuzzleGenerationConditions,
  type FleetPuzzleProblemIdentity,
  fleetPuzzleRevealPolicies,
} from "@/games/fleet-puzzle/problem/problem";

function identityOf(
  conditions: Partial<FleetPuzzleGenerationConditions> = {},
): FleetPuzzleProblemIdentity {
  return {
    generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
    seed: "1000002",
    conditions: {
      size: 7,
      fleet: "432211",
      revealPolicy: "any",
      hardestTier: "placement",
      ...conditions,
    },
  };
}

describe("generateFleetPuzzleProblem", () => {
  test("同じ identity から同じ問題を作ること", () => {
    const first = generateFleetPuzzleProblem(identityOf());
    const second = generateFleetPuzzleProblem(identityOf());

    expect(second).toEqual(first);
  });

  test.each(fleetPuzzleRevealPolicies)(
    "%s の見せ方で、決めた段までの読みで解けて答えが1つの問題を作ること",
    (revealPolicy) => {
      const { problem } = generateFleetPuzzleProblem(
        identityOf({ revealPolicy }),
      );
      const board = createFleetPuzzleReadingBoard(problem.board);

      const trace = traceFleetPuzzleHumanSolve(board, {
        hardestTier: "placement",
      });
      const { solutions } = countFleetPuzzleSolutions(board);

      expect(trace.status).toBe("solved");
      expect(solutions).toEqual([trace.reading.ships]);
    },
  );

  describe("作った問題の、見えているマスを1つ隠した場合", () => {
    const { problem } = generateFleetPuzzleProblem(identityOf());
    const shownCells = problem.board.givens.flatMap((given, cellIndex) =>
      given === null ? [] : [cellIndex],
    );

    test("どのマスを隠しても、決めた段までの読みでは解けなくなること", () => {
      const statuses = shownCells.map(
        (shownCell) =>
          traceFleetPuzzleHumanSolve(
            createFleetPuzzleReadingBoard({
              ...problem.board,
              givens: problem.board.givens.with(shownCell, null),
            }),
            { hardestTier: "placement" },
          ).status,
      );

      expect(statuses.length).toBeGreaterThan(0);
      expect(statuses.every((status) => status === "stuck")).toBe(true);
    });
  });

  test("版の違う identity を拒むこと", () => {
    const act = () =>
      generateFleetPuzzleProblem({
        ...identityOf(),
        generatorVersion: "0" as typeof FLEET_PUZZLE_GENERATOR_VERSION,
      });

    expect(act).toThrow();
  });
});
