import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  assertShikakuBoard,
  type ShikakuBoard,
} from "@/games/shikaku/puzzle/board";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

/** どの問題も答えは1つなので、答えは持たず、決まりを全部満たしたかでクリアを決める。 */
export type ShikakuProblem = {
  board: ShikakuBoard;
};

/** 同じ identity から別の問題ができるように作り方を変えたら上げる。 */
export const SHIKAKU_GENERATOR_VERSION = "1";

export const SHIKAKU_MAXIMUM_ROWS = 12;
export const SHIKAKU_MAXIMUM_COLUMNS = 10;

// 1マスの四角は引けない。
const minimumClue = 2;

/** 敷き詰める四角のマスの数の選び方。 */
export const shikakuAreaProfiles = [
  "small",
  "medium",
  "large",
  "extra-large",
] as const;

export type ShikakuAreaProfile = (typeof shikakuAreaProfiles)[number];

export type ShikakuGenerationConditions = {
  rows: number;
  columns: number;
  areaProfile: ShikakuAreaProfile;
};

/** `seed` は候補番号（レベル × 1,000,000 + そのレベルの流れの中の番号）の10進表記。 */
export type ShikakuProblemIdentity = {
  generatorVersion: typeof SHIKAKU_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: ShikakuGenerationConditions;
};

export type ShikakuRecordedProblemIdentity = RecordedProblemIdentity;

export type ShikakuIdentifiedProblem = {
  problem: ShikakuProblem;
  identity: ShikakuProblemIdentity;
};

/**
 * 解くのに要る作業の量。読みの量は、読むモデル（`difficulty-analysis.ts`）で測った値。
 * - `oneAheadCount`・`deepLookaheadCount`: 1手先と、2手先以上の先読みの回数。
 * - `heldReadingCount`: 次の四角が決まるまでに読みを重ねる回数の最大。
 */
export type ShikakuSolveWorkload = {
  cellCount: number;
  clueCount: number;
  oneAheadCount: number;
  deepLookaheadCount: number;
  heldReadingCount: number;
};

export function assertShikakuProblem({ board }: ShikakuProblem): void {
  assertShikakuBoard(board);

  if (
    board.rows > SHIKAKU_MAXIMUM_ROWS ||
    board.columns > SHIKAKU_MAXIMUM_COLUMNS
  ) {
    throw new RangeError(
      `Shikaku board must be at most ${SHIKAKU_MAXIMUM_ROWS} rows and ${SHIKAKU_MAXIMUM_COLUMNS} columns`,
    );
  }

  const clues = board.clues.filter((clue) => clue !== null);
  if (clues.some((clue) => clue < minimumClue)) {
    throw new RangeError(`Shikaku clues must be at least ${minimumClue}`);
  }

  const clueSum = clues.reduce((sum, clue) => sum + clue, 0);
  if (clueSum !== board.clues.length) {
    throw new RangeError("Shikaku clues must add up to the board cell count");
  }
}

function isSideWithin(value: unknown, maximum: number): value is number {
  return isNonNegativeInteger(value) && value >= 2 && value <= maximum;
}

export function isCurrentShikakuProblemIdentity(
  value: unknown,
): value is ShikakuProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }
  const { rows, columns, areaProfile } = value.conditions;
  return (
    value.generatorVersion === SHIKAKU_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isSideWithin(rows, SHIKAKU_MAXIMUM_ROWS) &&
    isSideWithin(columns, SHIKAKU_MAXIMUM_COLUMNS) &&
    shikakuAreaProfiles.some((profile) => profile === areaProfile)
  );
}

export function isShikakuRecordedProblemIdentity(
  value: unknown,
): value is ShikakuRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: SHIKAKU_GENERATOR_VERSION,
    isProblemIdentity: isCurrentShikakuProblemIdentity,
  });
}

export function isShikakuSolveWorkload(
  value: unknown,
): value is ShikakuSolveWorkload {
  return (
    isRecordObject(value) &&
    isNonNegativeInteger(value.cellCount) &&
    value.cellCount <= SHIKAKU_MAXIMUM_ROWS * SHIKAKU_MAXIMUM_COLUMNS &&
    isNonNegativeInteger(value.clueCount) &&
    value.clueCount > 0 &&
    value.clueCount * minimumClue <= value.cellCount &&
    isNonNegativeInteger(value.oneAheadCount) &&
    isNonNegativeInteger(value.deepLookaheadCount) &&
    isNonNegativeInteger(value.heldReadingCount)
  );
}
