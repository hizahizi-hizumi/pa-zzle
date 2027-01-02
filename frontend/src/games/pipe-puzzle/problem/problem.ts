import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  type DifficultyLevel,
  isInNumericRange,
  type NumericRange,
  parseDifficultyLevel,
} from "@/games/difficulty";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** どの問題も答えは1通りなので、答えの向きは持たず、全部に水が届いたかでクリアを決める。 */
export type PipePuzzleProblem = {
  board: PipePuzzleBoard;
  /** マスの番号の順。数え方は `listPipeOpenings` を参照。 */
  initialTurns: readonly number[];
};

export const PIPE_PUZZLE_GENERATOR_VERSION = "2";

const columnsRange = {
  minimum: 5,
  maximum: 8,
} as const satisfies NumericRange;

const rowsRange = { minimum: 5, maximum: 10 } as const satisfies NumericRange;

/** `difficulty` は、盤を作るときに狙ったレベル。 */
export type PipePuzzleGenerationConditions = {
  difficulty: DifficultyLevel;
  columns: number;
  rows: number;
};

export type PipePuzzleProblemIdentity = {
  generatorVersion: typeof PIPE_PUZZLE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: PipePuzzleGenerationConditions;
};

export type PipePuzzleRecordedProblemIdentity = RecordedProblemIdentity;

export type PipePuzzleIdentifiedProblem = {
  problem: PipePuzzleProblem;
  identity: PipePuzzleProblemIdentity;
};

/**
 * 問題を解き切るのに要る作業の量。
 * - `requiredTurnCount`: 最初の向きから答えの向きまで回す回数の合計。
 * - `trialPipeCount`: 仮に向けて先を追うたびに、頭に置くパイプの延べ数。
 */
export type PipePuzzleSolveWorkload = {
  requiredTurnCount: number;
  trialPipeCount: number;
};

export function isPipePuzzleSolveWorkload(
  value: unknown,
): value is PipePuzzleSolveWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.requiredTurnCount) &&
    isNonNegativeInteger(value.trialPipeCount)
  );
}

export function assertPipePuzzleProblem({
  board,
  initialTurns,
}: PipePuzzleProblem): void {
  const cellCount = board.columns * board.rows;
  if (board.pipes.length !== cellCount || initialTurns.length !== cellCount) {
    throw new RangeError("Pipe Puzzle pipes must cover the board");
  }
  if (isPipePuzzleSolved(board, initialTurns)) {
    throw new RangeError("Pipe Puzzle problem must start with a dry pipe");
  }
}

function isIntegerInRange(value: unknown, range: NumericRange): boolean {
  return isPositiveInteger(value) && isInNumericRange(value, range);
}

export function isCurrentPipePuzzleProblemIdentity(
  value: unknown,
): value is PipePuzzleProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }
  const { difficulty, columns, rows } = value.conditions;
  return (
    value.generatorVersion === PIPE_PUZZLE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    typeof difficulty === "string" &&
    parseDifficultyLevel(difficulty) !== undefined &&
    isIntegerInRange(columns, columnsRange) &&
    isIntegerInRange(rows, rowsRange)
  );
}

export function isPipePuzzleRecordedProblemIdentity(
  value: unknown,
): value is PipePuzzleRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentPipePuzzleProblemIdentity,
  });
}
