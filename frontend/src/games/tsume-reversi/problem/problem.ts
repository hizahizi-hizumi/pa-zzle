import {
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";
import type { TsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board";
import { isTsumeReversiBoardNotation } from "@/games/tsume-reversi/puzzle/board-notation";
import {
  canTsumeReversiSideMove,
  isTsumeReversiAllBlack,
} from "@/games/tsume-reversi/puzzle/rules";

/** 黒から打つ。 */
export type TsumeReversiProblem = {
  initialBoard: TsumeReversiBoard;
};

export const TSUME_REVERSI_GENERATOR_VERSION = "1";

export type TsumeReversiGenerationConditions = {
  emptyCount: number;
};

/**
 * `seed` は乱数の種ではなく、始めの盤（`formatTsumeReversiBoard`）。それだけで問題が決まるので、
 * 候補の作り方を変えても、同じ identity からは同じ問題ができる。
 */
export type TsumeReversiProblemIdentity = {
  generatorVersion: typeof TSUME_REVERSI_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: TsumeReversiGenerationConditions;
};

export type TsumeReversiRecordedProblemIdentity = RecordedProblemIdentity;

export type TsumeReversiIdentifiedProblem = {
  problem: TsumeReversiProblem;
  identity: TsumeReversiProblemIdentity;
};

export function assertTsumeReversiProblem({
  initialBoard,
}: TsumeReversiProblem): void {
  if (isTsumeReversiAllBlack(initialBoard)) {
    throw new RangeError("Tsume Reversi problem must start with a white stone");
  }
  if (!canTsumeReversiSideMove(initialBoard, "black")) {
    throw new RangeError("Tsume Reversi problem must start with a black move");
  }
}

export function isCurrentTsumeReversiProblemIdentity(
  value: unknown,
): value is TsumeReversiProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === TSUME_REVERSI_GENERATOR_VERSION &&
    typeof value.seed === "string" &&
    isTsumeReversiBoardNotation(value.seed) &&
    isRecordObject(value.conditions) &&
    isNonNegativeInteger(value.conditions.emptyCount)
  );
}

export function isTsumeReversiRecordedProblemIdentity(
  value: unknown,
): value is TsumeReversiRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: TSUME_REVERSI_GENERATOR_VERSION,
    isProblemIdentity: isCurrentTsumeReversiProblemIdentity,
  });
}
