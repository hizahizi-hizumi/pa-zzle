import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import {
  assertLightsOffProblem,
  isLightsOffBoardSize,
  LIGHTS_OFF_GENERATOR_VERSION,
  type LightsOffBoardSize,
  type LightsOffIdentifiedProblem,
  type LightsOffProblemIdentity,
} from "@/games/lights-off/problem/problem";
import problemPoolJson from "@/games/lights-off/problem/problem-pool.json";
import {
  createEmptyLightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import {
  type LightsOffGrid,
  parseLightsOffGrid,
} from "@/games/lights-off/puzzle/grid-notation";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。始めの明かりは、消えた盤で答えのマスを押して作る。
 * - `candidateNumber`: レベル × 1,000,000 + そのレベルの流れの中の番号。identity の seed にする。
 * - `encodedSolution`: 答えの押すマス。`parseLightsOffGrid` の行を `/` でつなぐ。
 * - `minimumPressCount`: 同じ明かりを消せる押し方のうち、いちばん少ない押すマスの数。
 */
export type LightsOffProblemPoolEntry = readonly [
  candidateNumber: number,
  encodedSolution: string,
  minimumPressCount: number,
];

export type LightsOffPooledProblem = LightsOffIdentifiedProblem & {
  minimumPressCount: number;
};

type LightsOffProblemPool = {
  generatorVersion: typeof LIGHTS_OFF_GENERATOR_VERSION;
  levels: Record<LightsOffDifficulty, readonly LightsOffProblemPoolEntry[]>;
};

const { levels } = problemPoolJson as unknown as LightsOffProblemPool;

function decodeSolution(encodedSolution: string): LightsOffGrid & {
  size: LightsOffBoardSize;
} {
  const grid = parseLightsOffGrid(encodedSolution.split("/"));
  const { size } = grid.board;
  if (!isLightsOffBoardSize(size)) {
    throw new RangeError(`Unsupported Lights Off board size: ${size}`);
  }
  return { ...grid, size };
}

export function toLightsOffPoolIdentity([
  candidateNumber,
  encodedSolution,
]: LightsOffProblemPoolEntry): LightsOffProblemIdentity {
  const { size, board, flags } = decodeSolution(encodedSolution);
  return {
    generatorVersion: LIGHTS_OFF_GENERATOR_VERSION,
    seed: String(candidateNumber),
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
  const [, encodedSolution, minimumPressCount] = entry;
  const { board, flags } = decodeSolution(encodedSolution);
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
    minimumPressCount,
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
};

export function findLightsOffPoolProblemFeatures(
  difficulty: LightsOffDifficulty,
  problemId: string,
): LightsOffProblemFeatures | null {
  const entry = findLightsOffPoolEntryByProblemId(difficulty, problemId);
  if (entry === null) {
    return null;
  }
  const { board, initialLights } = toLightsOffPooledProblem(entry).problem;
  return {
    size: board.size,
    lightCount: listFlaggedLightsOffCells(initialLights).length,
  };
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
] as const satisfies readonly ProblemFeatureAxis<LightsOffProblemFeatures>[];

export type LightsOffProblemFeatureAxisId =
  (typeof lightsOffProblemFeatureAxes)[number]["id"];
