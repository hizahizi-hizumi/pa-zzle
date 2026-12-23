import { _private as deductionsPrivate } from "@/games/nurikabe/problem/generation/deductions";
import {
  _private as humanSolverPrivate,
  NURIKABE_LONG_TRIAL_ROUNDS,
  solveNurikabeLikeHuman,
} from "@/games/nurikabe/problem/generation/human-solver";
import researchReference from "@/games/nurikabe/problem/generation/research-reference.json";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

const { NURIKABE_SHAPE_LIMIT, NURIKABE_SHAPE_NODE_LIMIT } = deductionsPrivate;
const { NURIKABE_SHORT_TRIAL_ROUNDS, NURIKABE_TRIAL_ROUND_LIMIT } =
  humanSolverPrivate;

function formatSolution(cells: readonly ("sea" | "island" | null)[]): string {
  return cells
    .map((cell) => (cell === "sea" ? "#" : cell === "island" ? "." : "?"))
    .join("");
}

function dropZeroCounts(
  counts: Readonly<Record<string, number>>,
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(counts).filter(([, count]) => count > 0),
  );
}

describe("solveNurikabeLikeHuman", () => {
  const referenceCases = researchReference.items.map(
    ({ seed, rows, classification: _classification, ...expected }) =>
      [seed, parseNurikabeClueRows(rows), expected] as const,
  );
  const stoppingCases = [
    [
      "始めからルールに反する",
      "contradiction",
      parseNurikabeClueRows(["11.", "...", "..."]),
    ],
    ["答えが2つある", "stuck", parseNurikabeClueRows(["...", ".2.", "..."])],
  ] as const;

  const limits = {
    shape_limit: NURIKABE_SHAPE_LIMIT,
    shape_node_limit: NURIKABE_SHAPE_NODE_LIMIT,
    trial_round_limit: NURIKABE_TRIAL_ROUND_LIMIT,
    short_trial_rounds: NURIKABE_SHORT_TRIAL_ROUNDS,
    long_trial_rounds: NURIKABE_LONG_TRIAL_ROUNDS,
  };

  test("調査コードと同じ打ち切りの上限で読むこと", () => {
    expect(researchReference.reader).toMatchObject(limits);
  });

  test.each(referenceCases)(
    "調査コードの seed %i の問題で、答え・段ごとの数・打ち切りの量が調査コードと同じこと",
    (_, problem, expected) => {
      const { status, cells, features } = solveNurikabeLikeHuman(problem);

      expect(status).toBe("solved");
      expect({
        ...features,
        solution: formatSolution(cells),
        roundCountByTier: dropZeroCounts(features.roundCountByTier),
        cellCountByTier: dropZeroCounts(features.cellCountByTier),
      }).toEqual(expected);
    },
  );

  test.each(stoppingCases)(
    "%s問題を %s で止めること",
    (_, expected, problem) => {
      const { status } = solveNurikabeLikeHuman(problem);

      expect(status).toBe(expected);
    },
  );
});
