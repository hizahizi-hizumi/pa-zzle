import { isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  isKotobaAteWord,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

export type KotobaAteProblem = {
  answer: KotobaAteWord;
  /** 始めから開けて見せる文字の場所。 */
  openedIndex: number;
};

export const KOTOBA_ATE_GENERATOR_VERSION = "2";

const SEED_SEPARATOR = "/";

export type KotobaAteProblemIdentity = {
  generatorVersion: typeof KOTOBA_ATE_GENERATOR_VERSION;
  seed: string;
  conditions: Readonly<Record<string, never>>;
};

export type KotobaAteRecordedProblemIdentity = RecordedProblemIdentity;

export type KotobaAteIdentifiedProblem = {
  problem: KotobaAteProblem;
  identity: KotobaAteProblemIdentity;
};

function isKotobaAteProblem({
  answer,
  openedIndex,
}: {
  answer: unknown;
  openedIndex: number;
}): boolean {
  return (
    isKotobaAteWord(answer) &&
    Number.isInteger(openedIndex) &&
    openedIndex >= 0 &&
    openedIndex < answer.length
  );
}

export function assertKotobaAteProblem(problem: KotobaAteProblem): void {
  if (!isKotobaAteProblem(problem)) {
    throw new RangeError("Kotoba-ate problem must open a kana of its answer");
  }
}

export function createKotobaAteProblemIdentity({
  answer,
  openedIndex,
}: KotobaAteProblem): KotobaAteProblemIdentity {
  return {
    generatorVersion: KOTOBA_ATE_GENERATOR_VERSION,
    seed: `${openedIndex}${SEED_SEPARATOR}${answer}`,
    conditions: {},
  };
}

export function isCurrentKotobaAteProblemIdentity(
  value: unknown,
): value is KotobaAteProblemIdentity {
  if (
    !isRecordObject(value) ||
    value.generatorVersion !== KOTOBA_ATE_GENERATOR_VERSION ||
    typeof value.seed !== "string" ||
    !isRecordObject(value.conditions) ||
    Object.keys(value.conditions).length > 0
  ) {
    return false;
  }
  const [openedIndex, answer, ...rest] = value.seed.split(SEED_SEPARATOR);
  return (
    rest.length === 0 &&
    openedIndex !== "" &&
    isKotobaAteProblem({ answer, openedIndex: Number(openedIndex) })
  );
}

export function isKotobaAteRecordedProblemIdentity(
  value: unknown,
): value is KotobaAteRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: KOTOBA_ATE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentKotobaAteProblemIdentity,
  });
}
