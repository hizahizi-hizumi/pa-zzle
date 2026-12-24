import { isKotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";

const kotobaAteWordLengths = [4, 5, 6, 7] as const;

export type KotobaAteWordLength = (typeof kotobaAteWordLengths)[number];

export type KotobaAteWord = string;

function isKotobaAteWordLength(value: number): value is KotobaAteWordLength {
  return kotobaAteWordLengths.some((length) => length === value);
}

export function isKotobaAteWord(value: unknown): value is KotobaAteWord {
  return (
    typeof value === "string" &&
    isKotobaAteWordLength(value.length) &&
    [...value].every(isKotobaAteKana)
  );
}
