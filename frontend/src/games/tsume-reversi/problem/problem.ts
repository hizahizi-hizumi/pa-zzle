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

/** 読み切って解くのに要る作業の量。 */
export type TsumeReversiSolvingWork = {
  /** 白がいちばん長く粘るときに、全部黒にするまでに黒が打つ、最も少ない回数。 */
  blackTurnCount: number;
  /** 黒がいちばん少なく済む進め方でも、白が打つ回数。 */
  whiteReplyCount: number;
  /** 一目で良く見える手から順に読み、全部黒にできると言い切れるまでに、頭の中で打ってみる黒の手の数。 */
  readMoveCount: number;
};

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
