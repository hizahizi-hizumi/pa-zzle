import { isKotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";

/** 問題集を調べて作る処理が扱う文字数。 */
export const KOTOBA_ATE_WORD_LENGTH = 4;

export const kotobaAteWordLengths = [4, 5, 6, 7] as const;

export type KotobaAteWordLength = (typeof kotobaAteWordLengths)[number];

export type KotobaAteWord = string;

export type KotobaAteAcceptedWords = Pick<ReadonlySet<KotobaAteWord>, "has">;

export function isKotobaAteWordLength(
  value: number,
): value is KotobaAteWordLength {
  return kotobaAteWordLengths.some((length) => length === value);
}

export function readKotobaAteWordLength(
  word: KotobaAteWord,
): KotobaAteWordLength {
  const { length } = word;
  if (!isKotobaAteWordLength(length)) {
    throw new RangeError(`Unsupported Kotoba-ate word length: ${length}`);
  }
  return length;
}

export function isKotobaAteWord(value: unknown): value is KotobaAteWord {
  return (
    typeof value === "string" &&
    isKotobaAteWordLength(value.length) &&
    [...value].every(isKotobaAteKana)
  );
}
