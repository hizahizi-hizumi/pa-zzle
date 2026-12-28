import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  createLightsOffReader,
  LIGHTS_OFF_DEEPEST_READING,
  type LightsOffReadingStep,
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

/** 手が止まる所とみなす、1段の重さの下限。これより軽い段は、2手先を読んでも1か所か2か所を確かめるだけで決まる。 */
const HEAVY_STOP_COST = 6;

/**
 * 読むモデルが解いた道筋。
 * - `readingDepth`: いちばん深い読み。頭の中で続けて押すマスの数。
 * - `unlitStepCount`: 消えているマスを手がかりに使わないと、その深さでは押すマスが決まらない段の数。
 * - `stopCount`: 2手先以上を読み、`HEAVY_STOP_COST` 以上を確かめないと進めない段の数。
 * - `entryCount`: 最初に、1手先の読みで決まるマスの数。0 なら1か所目から止まる。
 * - `hiddenPressCount`: 最少の数と、始めに見えている離れた明かりの組の数との差。
 */
export type LightsOffReadingFeatures = LightsOffReadingWorkload & {
  readingDepth: number;
  unlitStepCount: number;
  stopCount: number;
  entryCount: number;
  hiddenPressCount: number;
};

/**
 * 違う読み方をする人が解いた道筋。
 * - `litOnlyReadingDepth`: 点いているマスだけを手がかりに使う人の、いちばん深い読み。
 *   人が追える深さで読み切れなければ、その深さより1つ大きい値。
 * - `rememberingReadingDepth`: 押さないと分かったマスを覚えておける人の、いちばん深い読み。
 * - `rememberingStopCount`: その人が、2手先以上を読まないと進めない段の数。
 */
export type LightsOffOtherReaderFeatures = {
  litOnlyReadingDepth: number;
  rememberingReadingDepth: number;
  rememberingStopCount: number;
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
  LightsOffOtherReaderFeatures &
  LightsOffShortcutFeatures;

/**
 * - `invalid`: 消せない明かり。
 * - `unsupported`: 消せるが、人が追える深さの読みでは押すマスが決まらない。最少の消し方が2通り以上ある問題を含む。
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

function getReadingDepth(steps: readonly LightsOffReadingStep[]): number {
  return Math.max(...steps.map(({ depth }) => depth));
}

export function summarizeLightsOffReading(
  { steps }: LightsOffReadingTrace,
  hiddenPressCount: number,
): LightsOffReadingFeatures {
  const [firstStep] = steps;
  const costs = steps.map(({ cost }) => cost);
  return {
    readingDepth: getReadingDepth(steps),
    stepCount: steps.length,
    unlitStepCount: steps.filter(({ needsUnlitCells }) => needsUnlitCells)
      .length,
    stopCount: steps.filter(
      ({ depth, cost }) => depth >= 2 && cost >= HEAVY_STOP_COST,
    ).length,
    heaviestStepCost: Math.max(...costs),
    totalCost: costs.reduce((sum, cost) => sum + cost, 0),
    entryCount: firstStep?.depth === 1 ? firstStep.pressedCells.length : 0,
    hiddenPressCount,
  };
}

export function summarizeRememberingReading({
  steps,
}: LightsOffReadingTrace): Pick<
  LightsOffOtherReaderFeatures,
  "rememberingReadingDepth" | "rememberingStopCount"
> {
  return {
    rememberingReadingDepth: getReadingDepth(steps),
    rememberingStopCount: steps.filter(({ depth }) => depth >= 2).length,
  };
}

/** 難易度を決める読み方のほかに、レベルに当てはまるかを見る読み方。 */
export const lightsOffOtherReadingStyles = {
  litOnly: { usesUnlitCells: false },
  remembering: { remembersRefuted: true },
} as const satisfies Record<string, LightsOffReadingStyle>;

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

/** `style` を渡すと、同じ問題を、その読み方をする人が読んだときの特徴になる。 */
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

  function readAs(otherStyle: LightsOffReadingStyle): LightsOffReadingTrace {
    return createLightsOffReader(readingBoard, {
      ...style,
      ...otherStyle,
    }).trace(lights, minimumPressCount);
  }

  const rememberingTrace = readAs(lightsOffOtherReadingStyles.remembering);
  const litOnlyTrace = readAs(lightsOffOtherReadingStyles.litOnly);
  if (!trace.solved || !rememberingTrace.solved) {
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
      ...summarizeRememberingReading(rememberingTrace),
      litOnlyReadingDepth: litOnlyTrace.solved
        ? getReadingDepth(litOnlyTrace.steps)
        : LIGHTS_OFF_DEEPEST_READING + 1,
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
