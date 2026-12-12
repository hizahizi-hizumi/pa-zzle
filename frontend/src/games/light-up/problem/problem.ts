import {
  assertLightUpBoard,
  type LightUpBoard,
  listLightUpNeighborIndices,
} from "@/games/light-up/puzzle/board";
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

/** 1問。答えは持たず、クリアは決まりを全部満たしたかで決める（どの問題も答えは1つ）。 */
export type LightUpProblem = {
  board: LightUpBoard;
};

/** 問題集の作り方を変えて、同じ identity から別の問題ができるようになったら上げる。 */
export const LIGHT_UP_GENERATOR_VERSION = "2";

export const LIGHT_UP_MAXIMUM_BOARD_SIZE = 10;

/** 問題集の盤面の一辺。 */
export const lightUpBoardSizes = [6, 7, 8, 9, 10] as const;

export type LightUpBoardSize = (typeof lightUpBoardSizes)[number];

/** 各マスを黒いマスにする確率。 */
export const lightUpBlackDensities = [0.15, 0.2, 0.25, 0.3] as const;

/** 数字を残す黒いマスの割合の目安。数字を外していき、この割合まで減ったら止める。 */
export const lightUpClueKeepRatios = [0, 0.3, 0.6] as const;

/**
 * 数字を外してよいかの確かめ方。外した後も成り立つときだけ外す。
 * - `reading`: 読むモデル（4手先まで調べる）で解ける。
 * - `single-lookahead`: 1手先までの読みで解ける。
 * - `uniqueness`: 答えが1つ（推理だけで解けるかは問わない）。
 */
export const lightUpClueRemovalChecks = [
  "reading",
  "uniqueness",
  "single-lookahead",
] as const;

export type LightUpClueRemovalCheck = (typeof lightUpClueRemovalChecks)[number];

/**
 * 候補を作る条件。どれも問題の難易度ではなく、候補が現れる領域を決める。
 * - `pointSymmetric`: 黒いマスを点対称に置くか。
 */
export type LightUpGenerationConditions = {
  size: LightUpBoardSize;
  blackDensity: (typeof lightUpBlackDensities)[number];
  pointSymmetric: boolean;
  clueRemovalCheck: LightUpClueRemovalCheck;
  clueKeepRatio: (typeof lightUpClueKeepRatios)[number];
};

/** `seed` は候補番号（レベル × 1,000,000 + そのレベルの流れの中の番号）の10進表記。 */
export type LightUpProblemIdentity = {
  generatorVersion: typeof LIGHT_UP_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: LightUpGenerationConditions;
};

export type LightUpRecordedProblemIdentity = RecordedProblemIdentity;

export type LightUpIdentifiedProblem = {
  problem: LightUpProblem;
  identity: LightUpProblemIdentity;
};

/**
 * 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使い、難易度の判定には使わない。
 * 白いマスの数のほかは、生成時に読むモデルで解いた量（終盤の手詰まりを除く）。
 * - `whiteCellCount`: 照らす白いマスの数。
 * - `basicRoundCount`: 基本の読みを当てた回数。流れが止まり、次に決められる所を探し直す回数を表す。
 * - `singleLookaheadStallCount`: 1手先の読み（数字の先読み・照らしの先読み）が要った手詰まりの回数。
 * - `chainStallCount`: 2手先以上の読みが要った手詰まりの回数。
 */
export type LightUpSolveWorkload = {
  whiteCellCount: number;
  basicRoundCount: number;
  singleLookaheadStallCount: number;
  chainStallCount: number;
};

function isBoardSize(value: unknown): value is number {
  return (
    isNonNegativeInteger(value) &&
    value >= 2 &&
    value <= LIGHT_UP_MAXIMUM_BOARD_SIZE
  );
}

export function assertLightUpProblem(problem: LightUpProblem): void {
  const { board } = problem;
  assertLightUpBoard(board);

  if (!isBoardSize(board.size)) {
    throw new RangeError(
      `Light Up board must be at most ${LIGHT_UP_MAXIMUM_BOARD_SIZE}×${LIGHT_UP_MAXIMUM_BOARD_SIZE}`,
    );
  }

  if (!board.squares.some((square) => square.kind === "white")) {
    throw new RangeError("Light Up board must have a white square to light");
  }

  const unsatisfiableClue = board.squares.some(
    function exceedsWhiteNeighbors(square, cellIndex) {
      if (square.kind !== "black" || square.clue === null) {
        return false;
      }
      const whiteNeighborCount = listLightUpNeighborIndices(
        board.size,
        cellIndex,
      ).filter((neighbor) => board.squares[neighbor]?.kind === "white").length;
      return square.clue > whiteNeighborCount;
    },
  );
  if (unsatisfiableClue) {
    throw new RangeError(
      "Light Up clue must not exceed its white neighbor count",
    );
  }
}

function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  return values.includes(value as T);
}

/** 記録など外部から読み戻した値を確かめる。 */
export function isCurrentLightUpProblemIdentity(
  value: unknown,
): value is LightUpProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }
  const { conditions } = value;
  return (
    value.generatorVersion === LIGHT_UP_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isOneOf(lightUpBoardSizes, conditions.size) &&
    isOneOf(lightUpBlackDensities, conditions.blackDensity) &&
    typeof conditions.pointSymmetric === "boolean" &&
    isOneOf(lightUpClueRemovalChecks, conditions.clueRemovalCheck) &&
    isOneOf(lightUpClueKeepRatios, conditions.clueKeepRatio)
  );
}

/** 記録から読み戻した値が、問題の識別情報として読めるかを確かめる。 */
export function isLightUpRecordedProblemIdentity(
  value: unknown,
): value is LightUpRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: LIGHT_UP_GENERATOR_VERSION,
    isProblemIdentity: isCurrentLightUpProblemIdentity,
  });
}

export function isLightUpSolveWorkload(
  value: unknown,
): value is LightUpSolveWorkload {
  return (
    isRecordObject(value) &&
    isNonNegativeInteger(value.whiteCellCount) &&
    value.whiteCellCount > 0 &&
    value.whiteCellCount <=
      LIGHT_UP_MAXIMUM_BOARD_SIZE * LIGHT_UP_MAXIMUM_BOARD_SIZE &&
    isNonNegativeInteger(value.basicRoundCount) &&
    value.basicRoundCount > 0 &&
    isNonNegativeInteger(value.singleLookaheadStallCount) &&
    isNonNegativeInteger(value.chainStallCount)
  );
}
