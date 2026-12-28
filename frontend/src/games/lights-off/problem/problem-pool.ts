import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import {
  assertLightsOffProblem,
  isLightsOffBoardSize,
  LIGHTS_OFF_GENERATOR_VERSION,
  type LightsOffBoardSize,
  type LightsOffIdentifiedProblem,
  type LightsOffProblem,
  type LightsOffProblemIdentity,
  type LightsOffReadingWorkload,
} from "@/games/lights-off/problem/problem";
import problemPoolJson from "@/games/lights-off/problem/problem-pool.json";
import {
  createEmptyLightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import {
  formatLightsOffGrid,
  type LightsOffGrid,
  parseLightsOffGrid,
} from "@/games/lights-off/puzzle/grid-notation";
import {
  applyLightsOffPresses,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。始めの明かりは、消えた盤で答えのマスを押して作る。
 * - `encodedSolution`: 答えの押すマス。`parseLightsOffGrid` の行を `/` でつなぐ。どの問題も、同じ明かりを消せる
 *   押し方のうち、押すマスがいちばん少ないただ1つの押し方なので、押すマスの数が最少の数になる。
 * - 続く3つの数は `LightsOffReadingWorkload` の値。
 */
export type LightsOffProblemPoolEntry = readonly [
  encodedSolution: string,
  stepCount: number,
  heaviestStepCost: number,
  totalCost: number,
];

export type LightsOffPooledProblem = LightsOffIdentifiedProblem & {
  minimumPressCount: number;
  workload: LightsOffReadingWorkload;
};

export type LightsOffProblemPool = {
  generatorVersion: typeof LIGHTS_OFF_GENERATOR_VERSION;
  levels: Record<LightsOffDifficulty, readonly LightsOffProblemPoolEntry[]>;
};

const { levels } = problemPoolJson as unknown as LightsOffProblemPool;

const rowSeparator = "/";

export function encodeLightsOffSolution(solution: LightsOffGrid): string {
  return formatLightsOffGrid(solution).join(rowSeparator);
}

export function decodeLightsOffSolution(
  encodedSolution: string,
): LightsOffGrid & {
  size: LightsOffBoardSize;
} {
  const grid = parseLightsOffGrid(encodedSolution.split(rowSeparator));
  const { size } = grid.board;
  if (!isLightsOffBoardSize(size)) {
    throw new RangeError(`Unsupported Lights Off board size: ${size}`);
  }
  return { ...grid, size };
}

export function toLightsOffPoolIdentity([
  encodedSolution,
]: LightsOffProblemPoolEntry): LightsOffProblemIdentity {
  const { size, board, flags } = decodeLightsOffSolution(encodedSolution);
  return {
    generatorVersion: LIGHTS_OFF_GENERATOR_VERSION,
    seed: encodedSolution,
    conditions: {
      size,
      holeCount: board.holeCellIndices.length,
      pressCount: listFlaggedLightsOffCells(flags).length,
    },
  };
}

export function toLightsOffPooledProblem(
  entry: LightsOffProblemPoolEntry,
): LightsOffPooledProblem {
  const [encodedSolution, stepCount, heaviestStepCost, totalCost] = entry;
  const { board, flags } = decodeLightsOffSolution(encodedSolution);
  const problem = {
    board,
    initialLights: applyLightsOffPresses(
      board,
      createEmptyLightsOffCellFlags(board),
      flags,
    ),
  };
  assertLightsOffProblem(problem);
  return {
    problem,
    identity: toLightsOffPoolIdentity(entry),
    minimumPressCount: listFlaggedLightsOffCells(flags).length,
    workload: { stepCount, heaviestStepCost, totalCost },
  };
}

export function listLightsOffPoolEntries(
  difficulty: LightsOffDifficulty,
): readonly LightsOffProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toLightsOffPoolIdentity);

export function listLightsOffPoolProblemIds(
  difficulty: LightsOffDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findLightsOffPoolEntryByProblemId(
  difficulty: LightsOffDifficulty,
  problemId: string,
): LightsOffProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export type LightsOffProblemFeatures = {
  size: number;
  lightCount: number;
  /** 上下左右のどこにも点いた明かりが無い、点いた明かりの数。斜めは見ない。 */
  isolatedLightCount: number;
  holeCount: number;
};

export function readLightsOffProblemFeatures({
  board,
  initialLights,
}: LightsOffProblem): LightsOffProblemFeatures {
  const lightCells = listFlaggedLightsOffCells(initialLights);
  return {
    size: board.size,
    lightCount: lightCells.length,
    isolatedLightCount: lightCells.filter((lightCell) =>
      listLightsOffAffectedCells(board, lightCell).every(
        (cellIndex) => cellIndex === lightCell || !initialLights[cellIndex],
      ),
    ).length,
    holeCount: board.holeCellIndices.length,
  };
}

export function findLightsOffPoolProblemFeatures(
  difficulty: LightsOffDifficulty,
  problemId: string,
): LightsOffProblemFeatures | null {
  const entry = findLightsOffPoolEntryByProblemId(difficulty, problemId);
  return entry === null
    ? null
    : readLightsOffProblemFeatures(toLightsOffPooledProblem(entry).problem);
}

export const lightsOffProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
  {
    id: "light-count",
    getValue({ lightCount }) {
      return createCountFeatureValue(lightCount);
    },
  },
  {
    id: "isolated-light-count",
    getValue({ isolatedLightCount }) {
      return createCountFeatureValue(isolatedLightCount);
    },
  },
  {
    id: "hole-count",
    getValue({ holeCount }) {
      return createCountFeatureValue(holeCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<LightsOffProblemFeatures>[];

export type LightsOffProblemFeatureAxisId =
  (typeof lightsOffProblemFeatureAxes)[number]["id"];
