import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import { createPipePuzzleInitialTurns } from "@/games/pipe-puzzle/problem/initial-turns";
import {
  assertPipePuzzleProblem,
  PIPE_PUZZLE_GENERATOR_VERSION,
  type PipePuzzleIdentifiedProblem,
  type PipePuzzleProblemIdentity,
  type PipePuzzleSolveWorkload,
} from "@/games/pipe-puzzle/problem/problem";
import problemPoolJson from "@/games/pipe-puzzle/problem/problem-pool.json";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import type { PipeKind } from "@/games/pipe-puzzle/puzzle/pipe";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。最初の向きは identity から作るので持たない。
 * - `encodedPipes`: パイプの種類を `pipeCodes` の1文字で書き、上の行から `/` でつなぐ。
 * - `requiredTurnCount`・`trialPipeCount`: `PipePuzzleSolveWorkload` の値。
 */
export type PipePuzzleProblemPoolEntry = readonly [
  seed: string,
  encodedPipes: string,
  requiredTurnCount: number,
  trialPipeCount: number,
];

export type PipePuzzlePooledProblem = PipePuzzleIdentifiedProblem & {
  workload: PipePuzzleSolveWorkload;
};

export type PipePuzzleProblemPool = {
  generatorVersion: typeof PIPE_PUZZLE_GENERATOR_VERSION;
  levels: Record<PipePuzzleDifficulty, readonly PipePuzzleProblemPoolEntry[]>;
};

const { levels } = problemPoolJson as unknown as PipePuzzleProblemPool;

const rowSeparator = "/";

const pipeCodes = {
  end: "e",
  straight: "s",
  curve: "c",
  tee: "t",
} as const satisfies Record<PipeKind, string>;

const pipeKindByCode = new Map<string, PipeKind>(
  (Object.keys(pipeCodes) as PipeKind[]).map((kind) => [pipeCodes[kind], kind]),
);

export function encodePipePuzzleBoard({
  columns,
  pipes,
}: PipePuzzleBoard): string {
  const codes = pipes.map((kind) => pipeCodes[kind]).join("");
  return Array.from({ length: pipes.length / columns }, (_, row) =>
    codes.slice(row * columns, (row + 1) * columns),
  ).join(rowSeparator);
}

export function decodePipePuzzleBoard(encodedPipes: string): PipePuzzleBoard {
  const rows = encodedPipes.split(rowSeparator);
  const columns = rows[0]?.length ?? 0;
  const pipes = rows.flatMap((row) =>
    Array.from(row).flatMap((code) => pipeKindByCode.get(code) ?? []),
  );
  if (
    columns === 0 ||
    rows.some((row) => row.length !== columns) ||
    pipes.length !== columns * rows.length
  ) {
    throw new RangeError(`Invalid Pipe Puzzle pipes: ${encodedPipes}`);
  }
  return { columns, rows: rows.length, pipes };
}

function toPipePuzzlePoolIdentity(
  [seed, encodedPipes]: PipePuzzleProblemPoolEntry,
  difficulty: PipePuzzleDifficulty,
): PipePuzzleProblemIdentity {
  const { columns, rows } = decodePipePuzzleBoard(encodedPipes);
  return {
    generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
    seed,
    conditions: { difficulty, columns, rows },
  };
}

export function toPipePuzzlePooledProblem(
  entry: PipePuzzleProblemPoolEntry,
  difficulty: PipePuzzleDifficulty,
): PipePuzzlePooledProblem {
  const [, encodedPipes, requiredTurnCount, trialPipeCount] = entry;
  const identity = toPipePuzzlePoolIdentity(entry, difficulty);
  const board = decodePipePuzzleBoard(encodedPipes);
  const problem = {
    board,
    initialTurns: createPipePuzzleInitialTurns(board, identity),
  };
  assertPipePuzzleProblem(problem);
  return {
    problem,
    identity,
    workload: { requiredTurnCount, trialPipeCount },
  };
}

export function listPipePuzzlePoolEntries(
  difficulty: PipePuzzleDifficulty,
): readonly PipePuzzleProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toPipePuzzlePoolIdentity);

export function listPipePuzzlePoolProblemIds(
  difficulty: PipePuzzleDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findPipePuzzlePoolEntryByProblemId(
  difficulty: PipePuzzleDifficulty,
  problemId: string,
): PipePuzzleProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export type PipePuzzleProblemFeatures = {
  rows: number;
  columns: number;
  straightCount: number;
  cornerEndCount: number;
};

export function readPipePuzzleProblemFeatures({
  columns,
  rows,
  pipes,
}: PipePuzzleBoard): PipePuzzleProblemFeatures {
  const corners = [0, columns - 1, (rows - 1) * columns, rows * columns - 1];
  return {
    rows,
    columns,
    straightCount: pipes.filter((kind) => kind === "straight").length,
    cornerEndCount: corners.filter((cellIndex) => pipes[cellIndex] === "end")
      .length,
  };
}

export function findPipePuzzlePoolProblemFeatures(
  difficulty: PipePuzzleDifficulty,
  problemId: string,
): PipePuzzleProblemFeatures | null {
  const entry = findPipePuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry === null
    ? null
    : readPipePuzzleProblemFeatures(decodePipePuzzleBoard(entry[1]));
}

export const pipePuzzleProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ rows, columns }) {
      return createBoardSizeFeatureValue(rows, columns);
    },
  },
  {
    id: "straight-count",
    getValue({ straightCount }) {
      return createCountFeatureValue(straightCount);
    },
  },
  {
    id: "corner-end-count",
    getValue({ cornerEndCount }) {
      return createCountFeatureValue(cornerEndCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<PipePuzzleProblemFeatures>[];

export type PipePuzzleProblemFeatureAxisId =
  (typeof pipePuzzleProblemFeatureAxes)[number]["id"];
