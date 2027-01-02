import type { Kana } from "@/games/kana";
import { readRomaji } from "@/games/romaji";
import type {
  Tutorial,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";
import {
  emptyWadoKaichinReadingDraft,
  markWadoKaichinDraftUsed,
  type WadoKaichinReadingDraft,
} from "@/games/wado-kaichin/puzzle/reading-draft";
import {
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
  type WadoKaichinPlace,
  type WadoKaichinSurroundings,
} from "@/games/wado-kaichin/puzzle/rules";
import {
  emptyWadoKaichinState,
  placeWadoKaichinKanji,
  type WadoKaichinState,
} from "@/games/wado-kaichin/puzzle/state";
import {
  wadoKaichinGuideDictionary,
  wadoKaichinGuideExamples,
} from "@/games/wado-kaichin/tutorial/guide-examples";

export type WadoKaichinTutorialRuleId = "all-four-words";

/** `reading` を打って `kanji` を入れる手順。 */
export type WadoKaichinTutorialStep =
  TutorialStep<WadoKaichinTutorialRuleId> & { reading: string; kanji: string };

export type WadoKaichinTutorialBoardState = {
  surroundings: WadoKaichinSurroundings;
  puzzleState: WadoKaichinState;
  draft: WadoKaichinReadingDraft;
};

export type WadoKaichinTutorialAction =
  | { type: "write-reading"; draft: WadoKaichinReadingDraft }
  | { type: "place-kanji"; kanji: string };

export type WadoKaichinTutorialTarget =
  | { type: "kana"; kana: Kana }
  | { type: "kanji"; kanji: string };

type WadoKaichinTutorialSituation = TutorialSituation<
  WadoKaichinTutorialRuleId,
  WadoKaichinTutorialStep
>;

const steps: readonly WadoKaichinTutorialStep[] = [
  {
    message: {
      headline:
        "左と上の字の後ろ、右と下の字の前に\n続けて熟語になる1字を探します",
      detail: "試しに「おお」と打って「大」を選びます",
    },
    introducedRuleId: null,
    reading: "おお",
    kanji: "大",
  },
  {
    message: {
      headline: "「大物」だけが熟語なので\n下の矢印だけが太くなりました",
      detail: "人生・学生・生命・生物になる「生」を\n「せい」と打って選びます",
    },
    introducedRuleId: "all-four-words",
    reading: "せい",
    kanji: "生",
  },
];

export const WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT = steps.length;

export const wadoKaichinTutorialRecap: readonly string[] = [
  "熟語は、左から右、上から下へ読む",
  "熟語になった所の矢印が太くなる",
  "4つとも熟語になればクリア",
];

export function listWadoKaichinTutorialMatchedPlaces({
  surroundings,
  puzzleState,
}: WadoKaichinTutorialBoardState): readonly WadoKaichinPlace[] {
  return listWadoKaichinMatchedPlaces(
    surroundings,
    puzzleState.center,
    wadoKaichinGuideDictionary,
  );
}

function getWrittenKana({ kana, used }: WadoKaichinReadingDraft): string {
  return used ? "" : kana;
}

/** 手順の中で、次に押す所。 */
export function findWadoKaichinTutorialTarget(
  { step }: WadoKaichinTutorialSituation,
  { draft }: WadoKaichinTutorialBoardState,
): WadoKaichinTutorialTarget | null {
  if (step === null) {
    return null;
  }
  const nextKana = step.reading[getWrittenKana(draft).length];
  return nextKana === undefined
    ? { type: "kanji", kanji: step.kanji }
    : { type: "kana", kana: nextKana };
}

/** 打ちかけの英字に母音を続けると、次に打つ字になるか。 */
function leadsToKana(pendingRomaji: string, kana: Kana | undefined): boolean {
  return [..."aiueo"].some(
    (vowel) => readRomaji(pendingRomaji, vowel).kana === kana,
  );
}

function followsReading(
  draft: WadoKaichinReadingDraft,
  reading: string,
): boolean {
  return (
    reading.startsWith(draft.kana) &&
    (draft.pendingRomaji === "" ||
      leadsToKana(draft.pendingRomaji, reading[draft.kana.length]))
  );
}

function perform(
  situation: WadoKaichinTutorialSituation,
  state: WadoKaichinTutorialBoardState,
  action: WadoKaichinTutorialAction,
): { state: WadoKaichinTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const ignored = { state, outcome: "ignored" } as const;
  if (step === null) {
    return ignored;
  }
  if (action.type === "write-reading") {
    return followsReading(action.draft, step.reading)
      ? { state: { ...state, draft: action.draft }, outcome: "continued" }
      : ignored;
  }
  const target = findWadoKaichinTutorialTarget(situation, state);
  if (target?.type !== "kanji" || target.kanji !== action.kanji) {
    return ignored;
  }
  const placed = {
    ...state,
    puzzleState: placeWadoKaichinKanji(state.puzzleState, action.kanji),
    draft: markWadoKaichinDraftUsed(state.draft),
  };
  return {
    state: placed,
    outcome: isWadoKaichinSolved(listWadoKaichinTutorialMatchedPlaces(placed))
      ? "solved"
      : "stepped",
  };
}

export const wadoKaichinTutorial: Tutorial<
  WadoKaichinTutorialRuleId,
  WadoKaichinTutorialStep,
  WadoKaichinTutorialBoardState,
  WadoKaichinTutorialAction
> = {
  intro: {
    purpose:
      "まわりの4つの漢字の\nどれとも熟語になる1字を\n穴に入れるパズルです",
    goalCaption: "「日」で4つとも熟語になりました",
  },
  rules: [{ id: "all-four-words", label: "4つとも熟語にする" }],
  steps,
  freePlay: {
    headline: "4つとも熟語になる1字を入れます",
    detail: null,
  },
  completion: {
    home: { headline: "4つとも熟語になりました", detail: null },
    play: { headline: "4つとも熟語になりました", detail: null },
  },
  start() {
    return {
      surroundings: wadoKaichinGuideExamples.practice,
      puzzleState: emptyWadoKaichinState,
      draft: emptyWadoKaichinReadingDraft,
    };
  },
  goal() {
    return {
      surroundings: wadoKaichinGuideExamples.solved,
      puzzleState: placeWadoKaichinKanji(emptyWadoKaichinState, "日"),
      draft: emptyWadoKaichinReadingDraft,
    };
  },
  perform,
  describeViolation({ step }) {
    return step?.message ?? wadoKaichinTutorial.freePlay;
  },
};
