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
  countChaseStarts,
  getLightsOffMinimumPressCount,
  getLightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import type { LightsOffProblem } from "@/games/lights-off/problem/problem";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";

/**
 * - `chaseStartCount`: 1段ずつ追って押すときに、当てて押さないといけないマスの数。上下左右のうち、いちばん少ない向きの値。
 * - `glance`: 読まずに、見た目だけで消せるか。
 * - `readingDepth`: いちばん長く先を追う段の `depth`。
 * - `heaviestStepCellCount`: 1段の `checkedCellCount` のいちばん大きい値。
 * - `checkedCellCount`: 全部の段の `checkedCellCount` の和。
 */
export type LightsOffDifficultyFeatures = {
  size: number;
  holeCount: number;
  chaseStartCount: number;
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
  board,
  initialLights,
}: LightsOffProblem): LightsOffDifficultyAnalysis {
  const readingBoard = getLightsOffReadingBoard(board);
  if (!areLightsOffLightsSolvable(readingBoard, initialLights)) {
    return { status: "invalid" };
  }
  const { solved, steps } = readLightsOffProblem(readingBoard, initialLights);
  const solution = steps
    .flatMap(({ pressedCells }) => pressedCells)
    .sort((left, right) => left - right);
  if (
    !solved ||
    getLightsOffMinimumPressCount(readingBoard, solution) < solution.length
  ) {
    return { status: "unsupported" };
  }
  const cellCounts = steps.map(({ checkedCellCount }) => checkedCellCount);
  return {
    status: "analyzed",
    features: {
      size: board.size,
      holeCount: board.holeCellIndices.length,
      chaseStartCount: countChaseStarts(readingBoard, solution),
      minimumPressCount: solution.length,
      lightCount: listFlaggedLightsOffCells(initialLights).length,
      glance: solveLightsOffAtGlance(
        readingBoard,
        initialLights,
        solution.length,
      ),
      readingDepth: Math.max(...steps.map(({ depth }) => depth)),
      stepCount: steps.length,
      heaviestStepCellCount: Math.max(...cellCounts),
      checkedCellCount: cellCounts.reduce((sum, count) => sum + count, 0),
    },
    steps,
    solution,
  };
}
