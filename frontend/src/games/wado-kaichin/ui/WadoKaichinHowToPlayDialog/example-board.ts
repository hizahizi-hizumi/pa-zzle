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

/** 硬貨を置かない例の、まわりの漢字。どの漢字を入れても熟語にならない。 */
const noSurroundings: WadoKaichinSurroundings = {
  left: "",
  top: "",
  right: "",
  bottom: "",
};

export type WadoKaichinExampleState = {
  session: WadoKaichinSession;
  draft: WadoKaichinReadingDraft;
  /** 狭い画面のキーで選んでいる行。 */
  selectedRowIndex: number;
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
      ...createWadoKaichinSession(
        { surroundings: surroundings ?? noSurroundings },
        0,
      ),
      puzzleState: { center },
    },
    draft: { ...emptyWadoKaichinReadingDraft, kana: reading },
    selectedRowIndex: 0,
    followedStepCount: 0,
  };
}

/** 真ん中の漢字と読みが、始めと同じか。 */
function isAtStart(
  { center, reading }: WadoKaichinHowToPlayExample,
  { session, draft }: WadoKaichinExampleState,
): boolean {
  return (
    session.puzzleState.center === center &&
    draft.kana === reading &&
    draft.pendingRomaji === "" &&
    !draft.used
  );
}

/** 例を始めの形から変えたか。 */
export function isExampleChanged(
  example: WadoKaichinHowToPlayExample,
  state: WadoKaichinExampleState,
): boolean {
  return state.selectedRowIndex !== 0 || !isAtStart(example, state);
}

export function selectExampleRow(
  state: WadoKaichinExampleState,
  selectedRowIndex: number,
): WadoKaichinExampleState {
  return { ...state, selectedRowIndex };
}

/** 次に押す所。手がかりを出し終えたか、違う操作をした後は null。 */
export function findExampleHint(
  { steps }: WadoKaichinHowToPlayExample,
  { followedStepCount }: WadoKaichinExampleState,
): WadoKaichinExampleStep | null {
  return followedStepCount === null ? null : (steps[followedStepCount] ?? null);
}

/** 手がかりが示す操作か。 */
export function isHintedStep(
  example: WadoKaichinHowToPlayExample,
  state: WadoKaichinExampleState,
  step: WadoKaichinExampleStep,
): boolean {
  return isSameStep(step, findExampleHint(example, state));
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

/** 本番と同じ入力と判定で、例を1手進める。始めの形に戻ったら、手がかりも始めから出す。 */
export function performExampleStep(
  example: WadoKaichinHowToPlayExample,
  state: WadoKaichinExampleState,
  step: WadoKaichinExampleStep,
  dictionary: WadoKaichinDictionary,
): WadoKaichinExampleState {
  if (state.session.status !== "playing") {
    return state;
  }
  const followed = isHintedStep(example, state, step);
  const performed = {
    ...state,
    ...(step.type === "kanji"
      ? {
          session: placeWadoKaichinSessionKanji(
            state.session,
            step.kanji,
            dictionary,
            0,
          ),
          draft: markWadoKaichinDraftUsed(state.draft),
        }
      : { draft: editDraft(state.draft, step) }),
  };
  if (
    performed.session === state.session &&
    performed.draft.used === state.draft.used &&
    performed.draft.kana === state.draft.kana
  ) {
    return state;
  }
  if (isAtStart(example, performed)) {
    return { ...performed, followedStepCount: 0 };
  }
  return {
    ...performed,
    followedStepCount: followed ? (state.followedStepCount ?? 0) + 1 : null,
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
