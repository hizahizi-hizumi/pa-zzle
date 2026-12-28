import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  createLightsOffReader,
  type LightsOffReadingStyle,
  type LightsOffReadingTrace,
} from "@/games/lights-off/problem/generation/human-solver";
import {
  lightsOffAppearances,
  measureStraightSolveChance,
} from "@/games/lights-off/problem/generation/naive-solver";
import {
  countDirectionsClearedByMemorizedProcedure,
  countDirectionsClearedInFirstPass,
  listLightsOffProcedures,
} from "@/games/lights-off/problem/generation/procedure";
import {
  createLightsOffReadingBoard,
  findLightsOffSolution,
  type LightsOffReadingBoard,
  listEquivalentSolutions,
} from "@/games/lights-off/problem/generation/reading-board";
import type {
  LightsOffProblem,
  LightsOffReadingWorkload,
} from "@/games/lights-off/problem/problem";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";

/** 規模と、答えの盤の見た目。`clearFootprintCount` は、押した跡のうち、ほかの跡と重ならず形がそのまま見えるものの数。 */
export type LightsOffShapeFeatures = {
  size: number;
  holeCount: number;
  minimumPressCount: number;
  lightCount: number;
  clearFootprintCount: number;
  overlappedFootprintCount: number;
};

/**
 * 読むモデルが解いた道筋。
 * - `readingDepth`: いちばん深い読み。頭の中で続けて押すマスの数。
 * - `deepStepCount`: 2手先以上を読まないと進めない段の数。
 * - `entryCount`: 最初に、1手先の読みで決まるマスの数。0 なら1か所目から止まる。
 * - `hiddenPressCount`: 最少の数と、始めに見えている離れた明かりの組の数との差。
 */
export type LightsOffReadingFeatures = LightsOffReadingWorkload & {
  readingDepth: number;
  deepStepCount: number;
  entryCount: number;
  hiddenPressCount: number;
};

/**
 * 読まずに消せる道。
 * - `firstPassDirectionCount`・`memorizedProcedureDirectionCount`: 4つの向きのうち、手順で消せる向きの数。
 * - `straightSolveChance`: 見た目だけで最少の数を押して消える確率の、見た目の選び方の中の最大。
 */
export type LightsOffShortcutFeatures = {
  firstPassDirectionCount: number;
  memorizedProcedureDirectionCount: number;
  straightSolveChance: number;
};

export type LightsOffDifficultyFeatures = LightsOffShapeFeatures &
  LightsOffReadingFeatures &
  LightsOffShortcutFeatures;

/**
 * - `invalid`: 消せない明かり。
 * - `unsupported`: 消せるが、読むモデルの読みでは押すマスが決まらない。最少の消し方が2通り以上ある問題を含む。
 */
export type LightsOffDifficultyAnalysis =
  | { status: "invalid" }
  | { status: "unsupported" }
  | { status: "analyzed"; features: LightsOffDifficultyFeatures };

export function measureLightsOffShape(
  { size, cellCount, pressableCells, footprints }: LightsOffReadingBoard,
  lights: CellSet,
  minimumSolution: CellSet,
): LightsOffShapeFeatures {
  const marks = listCells(minimumSolution).map(
    (cellIndex) => footprints[cellIndex]!,
  );
  const minimumPressCount = marks.length;
  const clearFootprintCount = marks.filter((mark, index) =>
    marks.every(
      (other, otherIndex) =>
        index === otherIndex || (mark & other) === emptyCellSet,
    ),
  ).length;
  return {
    size,
    holeCount: cellCount - countCells(pressableCells),
    minimumPressCount,
    lightCount: countCells(lights),
    clearFootprintCount,
    overlappedFootprintCount: minimumPressCount - clearFootprintCount,
  };
}

export function summarizeLightsOffReading(
  { steps }: LightsOffReadingTrace,
  hiddenPressCount: number,
): LightsOffReadingFeatures {
  const [firstStep] = steps;
  const costs = steps.map(({ cost }) => cost);
  return {
    readingDepth: Math.max(...steps.map(({ depth }) => depth)),
    stepCount: steps.length,
    deepStepCount: steps.filter(({ depth }) => depth >= 2).length,
    heaviestStepCost: Math.max(...costs),
    totalCost: costs.reduce((sum, cost) => sum + cost, 0),
    entryCount: firstStep?.depth === 1 ? firstStep.pressedCells.length : 0,
    hiddenPressCount,
  };
}

export function measureLightsOffStraightSolveChance(
  board: LightsOffReadingBoard,
  lights: CellSet,
  minimumPressCount: number,
): number {
  return Math.max(
    ...lightsOffAppearances.map((appearance) =>
      measureStraightSolveChance(board, lights, minimumPressCount, appearance),
    ),
  );
}

/** `style` を変えると、同じ問題を、違う読み方をする人が読んだときの特徴になる。 */
export function analyzeLightsOffDifficulty(
  { board, initialLights }: LightsOffProblem,
  style?: LightsOffReadingStyle,
): LightsOffDifficultyAnalysis {
  const readingBoard = createLightsOffReadingBoard(board);
  const lights = toCellSet(listFlaggedLightsOffCells(initialLights));
  const solution = findLightsOffSolution(readingBoard, lights);
  if (solution === null) {
    return { status: "invalid" };
  }
  const solutions = listEquivalentSolutions(readingBoard, solution);
  const minimumPressCount = Math.min(...solutions.map(countCells));
  const [minimumSolution, ...otherMinimumSolutions] = solutions.filter(
    (presses) => countCells(presses) === minimumPressCount,
  );
  if (minimumSolution === undefined || otherMinimumSolutions.length > 0) {
    return { status: "unsupported" };
  }
  const reader = createLightsOffReader(readingBoard, style);
  const trace = reader.trace(lights, minimumPressCount);
  if (!trace.solved) {
    return { status: "unsupported" };
  }
  const procedures = listLightsOffProcedures(readingBoard);
  return {
    status: "analyzed",
    features: {
      ...measureLightsOffShape(readingBoard, lights, minimumSolution),
      ...summarizeLightsOffReading(
        trace,
        minimumPressCount - reader.countLightGroups(lights),
      ),
      firstPassDirectionCount: countDirectionsClearedInFirstPass(
        procedures,
        solutions,
      ),
      memorizedProcedureDirectionCount:
        countDirectionsClearedByMemorizedProcedure(procedures, solutions),
      straightSolveChance: measureLightsOffStraightSolveChance(
        readingBoard,
        lights,
        minimumPressCount,
      ),
    },
  };
}
