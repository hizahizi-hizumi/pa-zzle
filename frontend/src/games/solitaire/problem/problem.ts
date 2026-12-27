import { isRecordObject } from "@pa-zzle/shared/type-guards";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";
import {
  isSolitaireCard,
  SOLITAIRE_CARD_COUNT,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import {
  SOLITAIRE_COLUMN_COUNT,
  type SolitaireColumn,
} from "@/games/solitaire/puzzle/state";

export type SolitaireProblem = {
  columns: readonly SolitaireColumn[];
  stock: readonly SolitaireCard[];
};

export const SOLITAIRE_STOCK_CARD_COUNT =
  SOLITAIRE_CARD_COUNT -
  (SOLITAIRE_COLUMN_COUNT * (SOLITAIRE_COLUMN_COUNT + 1)) / 2;

/** 候補番号（`seed`）から配る仕方が変わり、同じ identity から別の配り方ができるようになったら上げる。 */
export const SOLITAIRE_GENERATOR_VERSION = "2";

export type SolitaireGenerationConditions = Readonly<Record<string, never>>;

export type SolitaireProblemIdentity = {
  generatorVersion: typeof SOLITAIRE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: SolitaireGenerationConditions;
};

export type SolitaireRecordedProblemIdentity = RecordedProblemIdentity;

export type SolitaireIdentifiedProblem = {
  problem: SolitaireProblem;
  identity: SolitaireProblemIdentity;
};

function listDealtCards({ columns, stock }: SolitaireProblem): SolitaireCard[] {
  return [...columns.flat(), ...stock];
}

export function assertSolitaireProblem(problem: SolitaireProblem): void {
  const { columns, stock } = problem;
  if (
    columns.length !== SOLITAIRE_COLUMN_COUNT ||
    columns.some((column, columnIndex) => column.length !== columnIndex + 1)
  ) {
    throw new RangeError(
      "Solitaire columns must hold 1 to 7 cards from left to right",
    );
  }
  if (stock.length !== SOLITAIRE_STOCK_CARD_COUNT) {
    throw new RangeError(
      `Solitaire stock must hold ${SOLITAIRE_STOCK_CARD_COUNT} cards`,
    );
  }
  const cards = listDealtCards(problem);
  if (
    !cards.every(isSolitaireCard) ||
    new Set(cards).size !== SOLITAIRE_CARD_COUNT
  ) {
    throw new RangeError("Solitaire problem must deal each card exactly once");
  }
}

export function isSolitaireCandidateSeed(seed: string): boolean {
  return /^(0|[1-9][0-9]*)$/.test(seed) && Number.isSafeInteger(Number(seed));
}

export function createSolitaireProblemIdentity(
  seed: string,
): SolitaireProblemIdentity {
  if (!isSolitaireCandidateSeed(seed)) {
    throw new RangeError(`Invalid solitaire problem seed: ${seed}`);
  }
  return {
    generatorVersion: SOLITAIRE_GENERATOR_VERSION,
    seed,
    conditions: {},
  };
}

export function isCurrentSolitaireProblemIdentity(
  value: unknown,
): value is SolitaireProblemIdentity {
  return (
    isRecordObject(value) &&
    isRecordObject(value.conditions) &&
    Object.keys(value.conditions).length === 0 &&
    value.generatorVersion === SOLITAIRE_GENERATOR_VERSION &&
    typeof value.seed === "string" &&
    isSolitaireCandidateSeed(value.seed)
  );
}

export function isSolitaireRecordedProblemIdentity(
  value: unknown,
): value is SolitaireRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: SOLITAIRE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentSolitaireProblemIdentity,
  });
}
