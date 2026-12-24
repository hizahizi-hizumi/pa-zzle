import {
  isKotobaAteWord,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import { isRecordObject } from "@/lib/type-guards";

export type KotobaAteProblem = {
  opener: KotobaAteWord;
  answer: KotobaAteWord;
};

export const KOTOBA_ATE_GENERATOR_VERSION = "1";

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
  opener,
  answer,
}: {
  opener: unknown;
  answer: unknown;
}): boolean {
  return (
    isKotobaAteWord(opener) && isKotobaAteWord(answer) && opener !== answer
  );
}

export function assertKotobaAteProblem(problem: KotobaAteProblem): void {
  if (!isKotobaAteProblem(problem)) {
    throw new RangeError("Kotoba-ate problem must have two different words");
  }
}

export function createKotobaAteProblemIdentity({
  opener,
  answer,
}: KotobaAteProblem): KotobaAteProblemIdentity {
  return {
    generatorVersion: KOTOBA_ATE_GENERATOR_VERSION,
    seed: `${opener}${SEED_SEPARATOR}${answer}`,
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
  const [opener, answer, ...rest] = value.seed.split(SEED_SEPARATOR);
  return rest.length === 0 && isKotobaAteProblem({ opener, answer });
}

export function isKotobaAteRecordedProblemIdentity(
  value: unknown,
): value is KotobaAteRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: KOTOBA_ATE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentKotobaAteProblemIdentity,
  });
}
