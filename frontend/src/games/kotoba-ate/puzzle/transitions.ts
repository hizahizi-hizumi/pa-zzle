import { getNextKotobaAteKanaForm } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteState } from "@/games/kotoba-ate/puzzle/state";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

export function appendKotobaAteKana(
  state: KotobaAteState,
  kana: string,
): KotobaAteState {
  const draft = (state.draft + kana).slice(0, KOTOBA_ATE_WORD_LENGTH);
  return draft === state.draft ? state : { ...state, draft };
}

export function eraseKotobaAteKana(state: KotobaAteState): KotobaAteState {
  return state.draft === ""
    ? state
    : { ...state, draft: state.draft.slice(0, -1) };
}

export function clearKotobaAteDraft(state: KotobaAteState): KotobaAteState {
  return state.draft === "" ? state : { ...state, draft: "" };
}

export function changeLastKotobaAteKanaForm(
  state: KotobaAteState,
): KotobaAteState {
  const last = state.draft.at(-1);
  if (last === undefined) {
    return state;
  }
  const next = getNextKotobaAteKanaForm(last);
  return next === last
    ? state
    : { ...state, draft: state.draft.slice(0, -1) + next };
}

export function submitKotobaAteDraft({
  guesses,
  draft,
}: KotobaAteState): KotobaAteState {
  return { guesses: [...guesses, draft], draft: "" };
}
