import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

export type KotobaAteState = {
  guesses: readonly KotobaAteWord[];
  draft: string;
};

export function createInitialKotobaAteState(): KotobaAteState {
  return { guesses: [], draft: "" };
}
