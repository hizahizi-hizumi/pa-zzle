import {
  changeKanaFormInKotobaAteDraft,
  chooseKotobaAteDraftSlot,
  createKotobaAteDraft,
  eraseKanaInKotobaAteDraft,
  type KotobaAteDraft,
  type KotobaAteKanaSource,
  placeKanaInKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  type KotobaAteOpenedAnswer,
  listKotobaAteCarriedKana,
  readKotobaAteDraftWord,
} from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteState } from "@/games/kotoba-ate/puzzle/state";

function replaceDraft(
  state: KotobaAteState,
  draft: KotobaAteDraft,
): KotobaAteState {
  return draft === state.draft ? state : { ...state, draft };
}

export function placeKotobaAteKana(
  openedAnswer: KotobaAteOpenedAnswer,
  state: KotobaAteState,
  kana: KotobaAteKana,
  source: KotobaAteKanaSource,
): KotobaAteState {
  const knownKana = listKotobaAteCarriedKana(openedAnswer, state);
  return replaceDraft(
    state,
    placeKanaInKotobaAteDraft(state.draft, kana, knownKana, source),
  );
}

export function eraseKotobaAteKana(state: KotobaAteState): KotobaAteState {
  return replaceDraft(state, eraseKanaInKotobaAteDraft(state.draft));
}

export function clearKotobaAteDraft(state: KotobaAteState): KotobaAteState {
  return {
    ...state,
    draft: createKotobaAteDraft(state.draft.placed.length),
  };
}

export function changeKotobaAteKanaForm(
  openedAnswer: KotobaAteOpenedAnswer,
  state: KotobaAteState,
): KotobaAteState {
  const knownKana = listKotobaAteCarriedKana(openedAnswer, state);
  return replaceDraft(
    state,
    changeKanaFormInKotobaAteDraft(state.draft, knownKana),
  );
}

export function chooseKotobaAteSlot(
  state: KotobaAteState,
  index: number,
): KotobaAteState {
  return replaceDraft(state, chooseKotobaAteDraftSlot(state.draft, index));
}

/** 空いた場所のある言葉は加えない。 */
export function submitKotobaAteDraft(
  openedAnswer: KotobaAteOpenedAnswer,
  state: KotobaAteState,
): KotobaAteState {
  const word = readKotobaAteDraftWord(openedAnswer, state);
  return word === null
    ? state
    : {
        guesses: [...state.guesses, word],
        draft: createKotobaAteDraft(word.length),
      };
}
