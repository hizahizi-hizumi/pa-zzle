import { assessNurikabeDifficulty } from "@/games/nurikabe/difficulty";
import { measureNurikabeScale } from "@/games/nurikabe/problem/difficulty-analysis";
import {
  NURIKABE_SHAPE_LIMIT,
  NURIKABE_SHAPE_NODE_LIMIT,
} from "@/games/nurikabe/problem/generation/deductions";
import {
  NURIKABE_LONG_TRIAL_ROUNDS,
  NURIKABE_SHORT_TRIAL_ROUNDS,
  NURIKABE_TRIAL_ROUND_LIMIT,
  solveNurikabeLikeHuman,
} from "@/games/nurikabe/problem/generation/human-solver";
import researchReference from "@/games/nurikabe/problem/generation/research-reference.json";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

type ReferenceItem = (typeof researchReference.items)[number];

function formatSolution(cells: readonly ("sea" | "island" | null)[]): string {
  return cells
    .map((cell) => (cell === "sea" ? "#" : cell === "island" ? "." : "?"))
    .join("");
}

function formatClassification(item: ReferenceItem): string {
  const problem = parseNurikabeClueRows(item.rows);
  const { features } = solveNurikabeLikeHuman(problem);
  const assessment = assessNurikabeDifficulty({
    status: "analyzed",
    scale: measureNurikabeScale(problem),
    features,
  });
  if (assessment.status === "classified") return assessment.difficulty;
  if (assessment.status !== "out-of-range") return assessment.status;
  return {
    "too-light": "out:too-light",
    "long-trial": "out:long-trial",
    "unlisted-combination": "out:size",
  }[assessment.reason];
}

function dropZeroCounts(
  counts: Readonly<Record<string, number>>,
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(counts).filter(([, count]) => count > 0),
  );
}

describe("solveNurikabeLikeHuman", () => {
  test("調査コードと同じ打ち切りの上限で読むこと", () => {
    const limits = {
      shape_limit: NURIKABE_SHAPE_LIMIT,
      shape_node_limit: NURIKABE_SHAPE_NODE_LIMIT,
      trial_round_limit: NURIKABE_TRIAL_ROUND_LIMIT,
      short_trial_rounds: NURIKABE_SHORT_TRIAL_ROUNDS,
      long_trial_rounds: NURIKABE_LONG_TRIAL_ROUNDS,
    };

    expect(limits).toEqual({
      shape_limit: researchReference.reader.shape_limit,
      shape_node_limit: researchReference.reader.shape_node_limit,
      trial_round_limit: researchReference.reader.trial_round_limit,
      short_trial_rounds: researchReference.reader.short_trial_rounds,
      long_trial_rounds: researchReference.reader.long_trial_rounds,
    });
  });

  test.each(researchReference.items.map((item) => [item.seed, item] as const))(
    "調査コードの seed %i の問題で、答え・段ごとの数・打ち切りの量が調査コードと同じこと",
    (_, item) => {
      const solve = solveNurikabeLikeHuman(parseNurikabeClueRows(item.rows));
      const { features } = solve;

      expect({
        status: solve.status,
        solution: formatSolution(solve.cells),
        maximumTier: features.maximumTier,
        roundCount: features.roundCount,
        roundCountByTier: dropZeroCounts(features.roundCountByTier),
        cellCountByTier: dropZeroCounts(features.cellCountByTier),
        entryCellCount: features.entryCellCount,
        thinRoundCount: features.thinRoundCount,
        hardRoundCount: features.hardRoundCount,
        longTrialChainMaximum: features.longTrialChainMaximum,
        shapeAbortCount: features.shapeAbortCount,
        shapeNodeCount: features.shapeNodeCount,
        initialUnknownCount: features.initialUnknownCount,
      }).toEqual({
        status: "solved",
        solution: item.solution,
        maximumTier: item.maximumTier,
        roundCount: item.roundCount,
        roundCountByTier: item.roundCountByTier,
        cellCountByTier: item.cellCountByTier,
        entryCellCount: item.entryCellCount,
        thinRoundCount: item.thinRoundCount,
        hardRoundCount: item.hardRoundCount,
        longTrialChainMaximum: item.longTrialChainMaximum,
        shapeAbortCount: item.shapeAbortCount,
        shapeNodeCount: item.shapeNodeCount,
        initialUnknownCount: item.initialUnknownCount,
      });
    },
  );

  test.each(researchReference.items.map((item) => [item.seed, item] as const))(
    "調査コードの seed %i の問題を、調査コードと同じに分類すること",
    (_, item) => {
      const classification = formatClassification(item);

      expect(classification).toBe(item.classification);
    },
  );

  test("数字の島が始めから決まりに反する問題を、矛盾として返すこと", () => {
    const solve = solveNurikabeLikeHuman(
      parseNurikabeClueRows(["11.", "...", "..."]),
    );

    expect(solve.status).toBe("contradiction");
  });

  test("答えが2つある問題を、決まらないマスを残して返すこと", () => {
    const solve = solveNurikabeLikeHuman(
      parseNurikabeClueRows(["...", ".2.", "..."]),
    );

    expect(solve.status).toBe("stuck");
  });
});
