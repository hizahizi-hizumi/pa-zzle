import {
  createKotobaAteDraft,
  type KotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

export type KotobaAteState = {
  guesses: readonly KotobaAteWord[];
  draft: KotobaAteDraft;
};

export function createInitialKotobaAteState(): KotobaAteState {
  return { guesses: [], draft: createKotobaAteDraft() };
}
