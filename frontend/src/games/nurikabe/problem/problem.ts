import {
  assertNurikabeClueGrid,
  type NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@/lib/type-guards";

/** 問題は盤の大きさと数字だけ。答えはどの問題も1つなので持たず、クリアは決まりで判定する。 */
export type NurikabeProblem = NurikabeClueGrid;

/**
 * 問題集を作った生成器（読むモデルと分類を含む）の版。作り直した問題集の問題を、前の版の記録と別の問題として扱うために上げる。
 */
export const NURIKABE_GENERATOR_VERSION = "2";

export type NurikabeGenerationConditions = {
  width: number;
  height: number;
};

/** `seed` は問題そのもの（盤の行を上からつないだ文字列。`.` は数字の無いマス、数字は36進1文字）。 */
export type NurikabeProblemIdentity = {
  generatorVersion: typeof NURIKABE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: NurikabeGenerationConditions;
};

/**
 * 問題を解き切るのに要る作業の量。
 * - `seaCellCount`: 答えで海になるマスの数。塗る手間と、1マスずつ海と決める読み。
 * - `roundCount`: 読むモデルが解き切るまでの段の数。次に決められるマスを探し直す回数を表す。
 * - `hardRoundCount`: そのうち段3以上（つながりの急所・島の形・仮置き）を使った段の数。盤の広い範囲を同時に考える読み。
 */
export type NurikabeSolveWorkload = {
  seaCellCount: number;
  roundCount: number;
  hardRoundCount: number;
};

/** 読むモデルが解き切るまでの読みの量。問題集の項目に持つ。 */
export type NurikabeReadingWorkload = Pick<
  NurikabeSolveWorkload,
  "roundCount" | "hardRoundCount"
>;

export type NurikabeRecordedProblemIdentity = RecordedProblemIdentity;

export type NurikabeIdentifiedProblem = {
  problem: NurikabeProblem;
  identity: NurikabeProblemIdentity;
};

function sumClues({ clues }: NurikabeProblem): number {
  return clues.reduce<number>((total, clue) => total + (clue ?? 0), 0);
}

export function assertNurikabeProblem(problem: NurikabeProblem): void {
  assertNurikabeClueGrid(problem);
  if (problem.clues.every((clue) => clue === null)) {
    throw new RangeError("Nurikabe problem must have a clue");
  }
  if (sumClues(problem) >= problem.width * problem.height) {
    throw new RangeError("Nurikabe islands must leave a sea cell");
  }
}

/** 島のマスの数は数字の合計なので、海のマスの数は答えを解かずに求まる。読みの量は解いて求めたものを受け取る。 */
export function getNurikabeSolveWorkload(
  problem: NurikabeProblem,
  reading: NurikabeReadingWorkload,
): NurikabeSolveWorkload {
  return {
    seaCellCount: problem.width * problem.height - sumClues(problem),
    roundCount: reading.roundCount,
    hardRoundCount: reading.hardRoundCount,
  };
}

/** 記録など外部から読み戻した値を確かめる。 */
export function isCurrentNurikabeProblemIdentity(
  value: unknown,
): value is NurikabeProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }

  const { width, height } = value.conditions;
  return (
    value.generatorVersion === NURIKABE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isPositiveInteger(width) &&
    isPositiveInteger(height)
  );
}

/** 記録から読み戻した値が、問題の識別情報として読めるかを確かめる。 */
export function isNurikabeRecordedProblemIdentity(
  value: unknown,
): value is NurikabeRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: NURIKABE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentNurikabeProblemIdentity,
  });
}

export function isNurikabeSolveWorkload(
  value: unknown,
): value is NurikabeSolveWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.seaCellCount) &&
    isPositiveInteger(value.roundCount) &&
    isNonNegativeInteger(value.hardRoundCount) &&
    value.hardRoundCount <= value.roundCount
  );
}
