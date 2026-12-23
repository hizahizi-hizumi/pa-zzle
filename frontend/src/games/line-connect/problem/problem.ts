import type { NumericRange } from "@/games/difficulty";
import { isInNumericRange } from "@/games/difficulty";
import {
  assertLineConnectBoard,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

/** どの問題も答えは1通りなので、答えの線は持たず、決まりを満たしたかでクリアを決める。 */
export type LineConnectProblem = {
  board: LineConnectBoard;
};

/** 同じ identity から別の問題ができるようになったら上げる。 */
export const LINE_CONNECT_GENERATOR_VERSION = "1";

export const lineConnectWidthRange = {
  minimum: 5,
  maximum: 8,
} as const satisfies NumericRange;

export const lineConnectHeightRange = {
  minimum: 5,
  maximum: 10,
} as const satisfies NumericRange;

export const lineConnectLineCountRange = {
  minimum: 4,
  maximum: 9,
} as const satisfies NumericRange;

export type LineConnectGenerationConditions = {
  width: number;
  height: number;
  lineCount: number;
};

export type LineConnectProblemIdentity = {
  generatorVersion: typeof LINE_CONNECT_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: LineConnectGenerationConditions;
};

export type LineConnectRecordedProblemIdentity = RecordedProblemIdentity;

export type LineConnectIdentifiedProblem = {
  problem: LineConnectProblem;
  identity: LineConnectProblemIdentity;
};

/**
 * 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使う。
 * - `readingCount`: 通り道の数だけでは決まらず、先を読む必要がある所の数。
 * - `lookaheadCount`: そのうち、線を何マスもたどって先まで読む所の数。
 */
export type LineConnectSolveWorkload = {
  cellCount: number;
  lineCount: number;
  readingCount: number;
  lookaheadCount: number;
};

function isIntegerInRange(
  value: unknown,
  range: NumericRange,
): value is number {
  return isNonNegativeInteger(value) && isInNumericRange(value, range);
}

export function assertLineConnectProblem({ board }: LineConnectProblem): void {
  assertLineConnectBoard(board);
  if (
    !isIntegerInRange(board.width, lineConnectWidthRange) ||
    !isIntegerInRange(board.height, lineConnectHeightRange) ||
    !isIntegerInRange(board.pairs.length, lineConnectLineCountRange)
  ) {
    throw new RangeError(
      `Line Connect problem is out of range: ${board.width}×${board.height}, ${board.pairs.length} lines`,
    );
  }
}

export function isCurrentLineConnectProblemIdentity(
  value: unknown,
): value is LineConnectProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }
  const { conditions } = value;
  return (
    value.generatorVersion === LINE_CONNECT_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isIntegerInRange(conditions.width, lineConnectWidthRange) &&
    isIntegerInRange(conditions.height, lineConnectHeightRange) &&
    isIntegerInRange(conditions.lineCount, lineConnectLineCountRange)
  );
}

export function isLineConnectRecordedProblemIdentity(
  value: unknown,
): value is LineConnectRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
    isProblemIdentity: isCurrentLineConnectProblemIdentity,
  });
}

export function isLineConnectSolveWorkload(
  value: unknown,
): value is LineConnectSolveWorkload {
  return (
    isRecordObject(value) &&
    isNonNegativeInteger(value.cellCount) &&
    value.cellCount > 0 &&
    isNonNegativeInteger(value.lineCount) &&
    value.lineCount > 0 &&
    isNonNegativeInteger(value.readingCount) &&
    isNonNegativeInteger(value.lookaheadCount) &&
    value.lookaheadCount <= value.readingCount
  );
}
