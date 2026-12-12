import {
  createProblemSeededRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";
import {
  isSolitaireCandidateSeed,
  SOLITAIRE_GENERATOR_VERSION,
  SOLITAIRE_STOCK_CARD_COUNT,
  type SolitaireIdentifiedProblem,
  type SolitaireProblemIdentity,
} from "@/games/solitaire/problem/problem";
import { SOLITAIRE_CARD_COUNT } from "@/games/solitaire/puzzle/card";
import { SOLITAIRE_COLUMN_COUNT } from "@/games/solitaire/puzzle/state";

function validateIdentity(identity: SolitaireProblemIdentity): void {
  if (identity.generatorVersion !== SOLITAIRE_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported solitaire generator version: ${identity.generatorVersion}`,
    );
  }
  if (!isSolitaireCandidateSeed(identity.seed)) {
    throw new RangeError(`Invalid solitaire problem seed: ${identity.seed}`);
  }
}

/**
 * 同じ identity からは同じ問題を作る。52枚を候補番号（`seed`）の文字列を種にした乱数で並べ、左から i 番目（0始まり）の列に
 * i + 1 枚、残りを山札にする（並べた後ろの24枚の先頭が、最初にめくる札）。難易度を指定して作る機能は持たず、
 * 問題集の生成スクリプトが、配った問題を分類して各難易度へ振り分ける。
 */
export function generateSolitaireProblem(
  identity: SolitaireProblemIdentity,
): SolitaireIdentifiedProblem {
  validateIdentity(identity);
  const cards = shuffleProblemValues(
    Array.from({ length: SOLITAIRE_CARD_COUNT }, (_, card) => card),
    createProblemSeededRandom(identity.seed),
  );
  return {
    problem: {
      columns: Array.from({ length: SOLITAIRE_COLUMN_COUNT }, (_, index) =>
        cards.slice((index * (index + 1)) / 2, ((index + 1) * (index + 2)) / 2),
      ),
      stock: cards.slice(SOLITAIRE_CARD_COUNT - SOLITAIRE_STOCK_CARD_COUNT),
    },
    identity,
  };
}
