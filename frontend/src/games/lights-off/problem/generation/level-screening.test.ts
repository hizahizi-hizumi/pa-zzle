import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  type LightsOffDifficulty,
  lightsOffLevelCombinations,
  lightsOffPooledTotalCosts,
} from "@/games/lights-off/difficulty";
import { analyzeLightsOffDifficulty } from "@/games/lights-off/problem/difficulty-analysis";
import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import { screenLightsOffCandidate } from "@/games/lights-off/problem/generation/level-screening";
import { createLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import reference from "@/games/lights-off/problem/generation/reading-reference.json";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import {
  createEmptyLightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";

const problems = reference.cases.map(({ solution }) => {
  const { board, flags } = decodeLightsOffSolution(solution);
  return {
    solution,
    scale: {
      size: board.size,
      holeCount: board.holeCellIndices.length,
      minimumPressCount: listFlaggedLightsOffCells(flags).length,
    },
    readingBoard: createLightsOffReadingBoard(board),
    pressedCells: toCellSet(listFlaggedLightsOffCells(flags)),
    assessment: assessLightsOffDifficulty(
      analyzeLightsOffDifficulty({
        board,
        initialLights: applyLightsOffPresses(
          board,
          createEmptyLightsOffCellFlags(board),
          flags,
        ),
      }),
    ),
  };
});

/** 盤の大きさ・穴の数・押す数が、レベルの範囲にある問題。 */
function listProblemsInScale(difficulty: LightsOffDifficulty) {
  const combination = lightsOffLevelCombinations[difficulty];
  return problems.filter(({ scale }) =>
    (["size", "holeCount", "minimumPressCount"] as const).every((key) =>
      isInNumericRange(scale[key], combination[key]),
    ),
  );
}

describe("screenLightsOffCandidate", () => {
  test.each(difficultyLevels)(
    "レベル$id で採るのは、分析して分類するとそのレベルになり、合計が採る範囲に入る問題だけであること",
    ({ id }) => {
      const accepted = listProblemsInScale(id).flatMap(
        ({ solution, readingBoard, pressedCells }) => {
          const screening = screenLightsOffCandidate(
            id,
            readingBoard,
            pressedCells,
          );
          return screening.status === "accepted"
            ? [{ solution, workload: screening.workload }]
            : [];
        },
      );

      expect(accepted.length).toBeGreaterThan(0);
      expect(accepted).toEqual(
        problems.flatMap(({ solution, assessment }) => {
          if (
            assessment.status !== "classified" ||
            assessment.difficulty !== id ||
            !isInNumericRange(
              assessment.features.totalCost,
              lightsOffPooledTotalCosts[id],
            )
          ) {
            return [];
          }
          const { stepCount, heaviestStepCost, totalCost } =
            assessment.features;
          return [
            { solution, workload: { stepCount, heaviestStepCost, totalCost } },
          ];
        }),
      );
    },
  );
});
