import { isKotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";

export const KOTOBA_ATE_WORD_LENGTH = 5;

export type KotobaAteWord = string;

export type KotobaAteAcceptedWords = Pick<ReadonlySet<KotobaAteWord>, "has">;

export function isKotobaAteWord(value: unknown): value is KotobaAteWord {
  return (
    typeof value === "string" &&
    value.length === KOTOBA_ATE_WORD_LENGTH &&
    [...value].every(isKotobaAteKana)
  );
}
