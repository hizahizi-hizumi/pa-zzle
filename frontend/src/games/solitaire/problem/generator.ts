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
