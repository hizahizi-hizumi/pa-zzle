import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import {
  createProblemSeededRandom,
  type ProblemSeed,
  shuffleProblemValues,
} from "@/games/problem-seed";
import {
  isSolitaireCard,
  SOLITAIRE_CARD_COUNT,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import {
  SOLITAIRE_COLUMN_COUNT,
  type SolitaireColumn,
} from "@/games/solitaire/puzzle/state";
import { isRecordObject } from "@/lib/type-guards";

/**
 * 配った札。`columns` は左から7列で、左から i 番目（0始まり）の列に i + 1 枚。`stock` は残りの24枚の山札で、先頭が最初にめくる札。
 * 山札の並びも1問に含める（何周でもめくれるので解けるかには効かないが、めくって出てくる順が変わる）。
 */
export type SolitaireProblem = {
  columns: readonly SolitaireColumn[];
  stock: readonly SolitaireCard[];
};

export const SOLITAIRE_STOCK_CARD_COUNT =
  SOLITAIRE_CARD_COUNT -
  (SOLITAIRE_COLUMN_COUNT * (SOLITAIRE_COLUMN_COUNT + 1)) / 2;

/** 候補番号（`seed`）から配る仕方が変わり、同じ identity から別の配り方ができるようになったら上げる。 */
export const SOLITAIRE_GENERATOR_VERSION = "2";

/** どの問題も同じ規模（52枚・7列）なので、生成条件を持たない。 */
export type SolitaireGenerationConditions = Readonly<Record<string, never>>;

/** 同じ問題を再現するための情報。`seed` は候補番号（0 以上の整数を10進で書いた文字列）。 */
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

function isSolitaireCandidateSeed(seed: string): boolean {
  return /^(0|[1-9][0-9]*)$/.test(seed) && Number.isSafeInteger(Number(seed));
}

/**
 * 候補番号から配る。52枚を候補番号の文字列を種にした乱数で並べ、左から i 番目（0始まり）の列に i + 1 枚、残りを山札にする
 * （並べた後ろの24枚の先頭が、最初にめくる札）。
 */
export function dealSolitaireProblem(seed: string): SolitaireProblem {
  const cards = shuffleProblemValues(
    Array.from({ length: SOLITAIRE_CARD_COUNT }, (_, card) => card),
    createProblemSeededRandom(seed),
  );
  return {
    columns: Array.from({ length: SOLITAIRE_COLUMN_COUNT }, (_, index) =>
      cards.slice((index * (index + 1)) / 2, ((index + 1) * (index + 2)) / 2),
    ),
    stock: cards.slice(SOLITAIRE_CARD_COUNT - SOLITAIRE_STOCK_CARD_COUNT),
  };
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

/** identity の `seed`（候補番号）から問題を配り直す。 */
export function restoreSolitaireProblem(
  identity: SolitaireProblemIdentity,
): SolitaireIdentifiedProblem {
  if (identity.generatorVersion !== SOLITAIRE_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported solitaire generator version: ${identity.generatorVersion}`,
    );
  }
  if (!isSolitaireCandidateSeed(identity.seed)) {
    throw new RangeError(`Invalid solitaire problem seed: ${identity.seed}`);
  }
  return { problem: dealSolitaireProblem(identity.seed), identity };
}

/** 記録・診断など外部から読み戻した値が、復元できる識別情報かを確かめる。 */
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
