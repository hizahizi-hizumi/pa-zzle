import {
  type LightsOffGlanceResult,
  solveLightsOffAtGlance,
} from "@/games/lights-off/problem/generation/glance-solver";
import {
  type LightsOffReadingTrace,
  readLightsOffProblem,
} from "@/games/lights-off/problem/generation/human-solver";
import {
  areLightsOffLightsSolvable,
  getLightsOffMinimumPressCount,
  getLightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import type { LightsOffProblem } from "@/games/lights-off/problem/problem";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";

/**
 * - `glance`: 読まずに、見た目だけで消せるか。
 * - `readingDepth`: いちばん長く先を追う段の `depth`。
 * - `heaviestStepCellCount`: 1段の `checkedCellCount` のいちばん大きい値。
 * - `checkedCellCount`: 全部の段の `checkedCellCount` の和。
 */
export type LightsOffDifficultyFeatures = {
  size: number;
  minimumPressCount: number;
  lightCount: number;
  glance: LightsOffGlanceResult;
  readingDepth: number;
  stepCount: number;
  heaviestStepCellCount: number;
  checkedCellCount: number;
};

/**
 * - `invalid`: 消せない明かり。
 * - `unsupported`: 消せるが、読むモデルの読みでは、最短の手数で消す押し方が決まらない。
 */
export type LightsOffDifficultyAnalysis =
  | { status: "invalid" }
  | { status: "unsupported" }
  | {
      status: "analyzed";
      features: LightsOffDifficultyFeatures;
      steps: LightsOffReadingTrace["steps"];
      solution: readonly number[];
    };

export function analyzeLightsOffDifficulty({
  board: { size },
  initialLights,
}: LightsOffProblem): LightsOffDifficultyAnalysis {
  const board = getLightsOffReadingBoard(size);
  if (!areLightsOffLightsSolvable(board, initialLights)) {
    return { status: "invalid" };
  }
  const { solved, steps } = readLightsOffProblem(board, initialLights);
  const solution = steps
    .flatMap(({ pressedCells }) => pressedCells)
    .sort((left, right) => left - right);
  if (
    !solved ||
    getLightsOffMinimumPressCount(board, solution) < solution.length
  ) {
    return { status: "unsupported" };
  }
  const cellCounts = steps.map(({ checkedCellCount }) => checkedCellCount);
  return {
    status: "analyzed",
    features: {
      size,
      minimumPressCount: solution.length,
      lightCount: listFlaggedLightsOffCells(initialLights).length,
      glance: solveLightsOffAtGlance(board, initialLights, solution.length),
      readingDepth: Math.max(...steps.map(({ depth }) => depth)),
      stepCount: steps.length,
      heaviestStepCellCount: Math.max(...cellCounts),
      checkedCellCount: cellCounts.reduce((sum, count) => sum + count, 0),
    },
    steps,
    solution,
  };
}
