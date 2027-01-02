import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  addKanaToWadoKaichinDraft,
  changeKanaFormInWadoKaichinDraft,
  emptyWadoKaichinReadingDraft,
  eraseWadoKaichinDraft,
  markWadoKaichinDraftUsed,
  type WadoKaichinReadingDraft,
} from "@/games/wado-kaichin/puzzle/reading-draft";
import {
  isWadoKaichinPlaceBeforeCenter,
  listWadoKaichinMatchedPlaces,
  type WadoKaichinSurroundings,
} from "@/games/wado-kaichin/puzzle/rules";
import {
  createWadoKaichinSession,
  placeWadoKaichinSessionKanji,
  type WadoKaichinSession,
} from "@/games/wado-kaichin/session/session";
import type {
  WadoKaichinExampleStep,
  WadoKaichinHowToPlayExample,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";

export type WadoKaichinExampleState = {
  session: WadoKaichinSession;
  draft: WadoKaichinReadingDraft;
  /** 手がかりのとおりに済ませた操作の数。手がかりと違う操作をした後は null。 */
  followedStepCount: number | null;
};

export function createExampleState({
  surroundings,
  center,
  reading,
}: WadoKaichinHowToPlayExample): WadoKaichinExampleState {
  return {
    session: {
      ...createWadoKaichinSession({ surroundings }, 0),
      puzzleState: { center },
    },
    draft: { ...emptyWadoKaichinReadingDraft, kana: reading },
    followedStepCount: 0,
  };
}

/** 次に押す所。手がかりを出し終えたか、違う操作をした後は null。 */
export function findExampleHint(
  { steps }: WadoKaichinHowToPlayExample,
  { followedStepCount }: WadoKaichinExampleState,
): WadoKaichinExampleStep | null {
  return followedStepCount === null ? null : (steps[followedStepCount] ?? null);
}

function isSameStep(
  left: WadoKaichinExampleStep,
  right: WadoKaichinExampleStep | null,
): boolean {
  switch (left.type) {
    case "kana":
      return right?.type === "kana" && right.kana === left.kana;
    case "kanji":
      return right?.type === "kanji" && right.kanji === left.kanji;
    case "change-form":
    case "erase":
      return right?.type === left.type;
  }
}

function editDraft(
  draft: WadoKaichinReadingDraft,
  step: Exclude<WadoKaichinExampleStep, { type: "kanji" }>,
): WadoKaichinReadingDraft {
  switch (step.type) {
    case "kana":
      return addKanaToWadoKaichinDraft(draft, step.kana);
    case "change-form":
      return changeKanaFormInWadoKaichinDraft(draft);
    case "erase":
      return eraseWadoKaichinDraft(draft);
  }
}

/** 本番と同じ入力と判定で、例を1手進める。何も変わらない操作では、渡した状態をそのまま返す。 */
export function performExampleStep(
  example: WadoKaichinHowToPlayExample,
  state: WadoKaichinExampleState,
  step: WadoKaichinExampleStep,
  dictionary: WadoKaichinDictionary,
): WadoKaichinExampleState {
  if (state.session.status !== "playing") {
    return state;
  }
  const followedStepCount = isSameStep(step, findExampleHint(example, state))
    ? (state.followedStepCount ?? 0) + 1
    : null;
  if (step.type !== "kanji") {
    const draft = editDraft(state.draft, step);
    return draft === state.draft
      ? state
      : { ...state, draft, followedStepCount };
  }
  const session = placeWadoKaichinSessionKanji(
    state.session,
    step.kanji,
    dictionary,
    0,
  );
  return session === state.session
    ? state
    : {
        session,
        draft: markWadoKaichinDraftUsed(state.draft),
        followedStepCount,
      };
}

/** 硬貨にできている熟語を、左・上・右・下の順に並べる。 */
export function listMadeWords(
  surroundings: WadoKaichinSurroundings,
  center: string | null,
  dictionary: WadoKaichinDictionary,
): string[] {
  return listWadoKaichinMatchedPlaces(surroundings, center, dictionary).map(
    (place) =>
      isWadoKaichinPlaceBeforeCenter(place)
        ? surroundings[place] + center
        : center + surroundings[place],
  );
}
