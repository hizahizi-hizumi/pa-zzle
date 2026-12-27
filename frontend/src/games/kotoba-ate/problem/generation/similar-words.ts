import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

export function differsByOneKana(
  word: KotobaAteWord,
  other: KotobaAteWord,
): boolean {
  return (
    word.length === other.length &&
    Array.from(word).filter((kana, index) => kana !== other[index]).length === 1
  );
}

const EDGE_LENGTH = 2;

/** 続けて解くと、前の答えが次の手がかりになる組か。 */
export function areSimilarKotobaAteAnswers(
  word: KotobaAteWord,
  other: KotobaAteWord,
): boolean {
  return (
    word.slice(0, EDGE_LENGTH) === other.slice(0, EDGE_LENGTH) ||
    word.slice(-EDGE_LENGTH) === other.slice(-EDGE_LENGTH) ||
    differsByOneKana(word, other)
  );
}
