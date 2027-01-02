import type { Kana } from "@/games/kana";
import { ERASE_BUTTON_NAME } from "@/games/play-vocabulary";
import { readRomaji } from "@/games/romaji";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  emptyWadoKaichinReadingDraft,
  markWadoKaichinDraftUsed,
  type WadoKaichinReadingDraft,
} from "@/games/wado-kaichin/puzzle/reading-draft";
import {
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
  type WadoKaichinSurroundings,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";
import {
  emptyWadoKaichinState,
  placeWadoKaichinKanji,
  type WadoKaichinState,
} from "@/games/wado-kaichin/puzzle/state";
import { wadoKaichinGuideExamples } from "@/games/wado-kaichin/tutorial/guide-examples";

export type WadoKaichinTutorialRuleId = "reading-order" | "match-together";

/** `reading` を打って `kanji` を入れる手順。 */
export type WadoKaichinTutorialStep =
  TutorialStep<WadoKaichinTutorialRuleId> & {
    reading: string;
    kanji: string;
    /** 並んだ漢字のどれを押すかを、自分で決めさせるか。 */
    choosesKanji: boolean;
    /** 自分で決めさせる手順で外れた漢字を入れた後の、直し方。 */
    correction: string | null;
  };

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
  | { type: "kanji"; kanji: string }
  /** 並んだ漢字のどれか。 */
  | { type: "any-kanji" }
  | { type: "erase" };

export type WadoKaichinTutorialHint = {
  message: TutorialMessage;
  target: WadoKaichinTutorialTarget;
};

export type WadoKaichinTutorial = Tutorial<
  WadoKaichinTutorialRuleId,
  WadoKaichinTutorialStep,
  WadoKaichinTutorialBoardState,
  WadoKaichinTutorialAction
>;

type WadoKaichinTutorialSituation = TutorialSituation<
  WadoKaichinTutorialRuleId,
  WadoKaichinTutorialStep
>;

const { lesson, solved } = wadoKaichinGuideExamples;

const steps: readonly WadoKaichinTutorialStep[] = [
  {
    message: {
      headline: "漢字は読みを打って入れます",
      detail: "印のキーで「しな」と打って\n並んだ「品」を押します",
    },
    introducedRuleId: null,
    reading: "しな",
    kanji: "品",
    choosesKanji: false,
    correction: null,
  },
  {
    message: {
      headline: "「品質」ができたので\n間の矢印が太くなりました",
      detail: "「ひと」と打って「本」の後に続き\n熟語になる漢字を押します",
    },
    introducedRuleId: "reading-order",
    reading: "ひと",
    kanji: "人",
    choosesKanji: true,
    correction: "「本」の後に続いて\n熟語になる漢字を押します",
  },
  {
    message: {
      headline: "上の「動」の矢印だけが\n細いままです",
      detail:
        "「たい」と打って「動」と「質」の\n両方と熟語になる漢字を押します",
    },
    introducedRuleId: "match-together",
    reading: "たい",
    kanji: "体",
    choosesKanji: true,
    correction: "「動」と「質」の両方と\n熟語になる漢字を押します",
  },
];

/** 手を離した後に探す漢字。 */
const answer = { reading: "もの", kanji: "物" } as const;

/** 手順と、手を離した後に自分で探す1字。 */
export const WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export const wadoKaichinTutorialRecap: readonly string[] = [
  "熟語は矢印の向きに読む",
  "熟語になると間の矢印が太くなる",
  "4つとも熟語になればクリア",
];

/** 読みを最後まで打ってあるか。漢字を入れた後も、並んだ漢字は残る。 */
function hasWritten(draft: WadoKaichinReadingDraft, reading: string): boolean {
  return draft.kana === reading && draft.pendingRomaji === "";
}

/** 読みの、次に打つ字。読みから外れた字を打ってある間は null。 */
function findNextKana(
  { kana, used }: WadoKaichinReadingDraft,
  reading: string,
): Kana | null {
  const written = used ? "" : kana;
  return reading.startsWith(written) ? (reading[written.length] ?? null) : null;
}

/** 手順の中で、次に押す所。 */
export function findWadoKaichinTutorialTarget(
  { step }: Pick<WadoKaichinTutorialSituation, "step">,
  { draft }: WadoKaichinTutorialBoardState,
): WadoKaichinTutorialTarget | null {
  if (step === null) {
    return null;
  }
  if (hasWritten(draft, step.reading)) {
    return step.choosesKanji
      ? { type: "any-kanji" }
      : { type: "kanji", kanji: step.kanji };
  }
  const nextKana = findNextKana(draft, step.reading);
  return nextKana === null ? null : { type: "kana", kana: nextKana };
}

/** 手を離した後の「ヒント」。漢字は言わず、読みまでを伝える。 */
export function findWadoKaichinTutorialHint({
  draft,
}: WadoKaichinTutorialBoardState): WadoKaichinTutorialHint {
  const headline = `「${answer.reading}」と読む漢字です`;
  if (hasWritten(draft, answer.reading)) {
    return {
      message: {
        headline,
        detail: "並んだ漢字から\n4つすべてと熟語になる漢字を押します",
      },
      target: { type: "any-kanji" },
    };
  }
  const nextKana = findNextKana(draft, answer.reading);
  return nextKana === null
    ? {
        message: {
          headline,
          detail: `${ERASE_BUTTON_NAME}を押して\n打った読みを消します`,
        },
        target: { type: "erase" },
      }
    : {
        message: { headline, detail: "印のキーを押して読みを打ちます" },
        target: { type: "kana", kana: nextKana },
      };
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

/** 「ヒント」の読みを、続けて打っている途中か。 */
export function followsWadoKaichinTutorialHint(
  draft: WadoKaichinReadingDraft,
): boolean {
  return followsReading(draft, answer.reading);
}

/** 細いままの矢印を、つながる漢字で言う。 */
function describeThinArrows(
  { surroundings, puzzleState }: WadoKaichinTutorialBoardState,
  dictionary: WadoKaichinDictionary,
): string {
  const { center } = puzzleState;
  const matched = listWadoKaichinMatchedPlaces(
    surroundings,
    center,
    dictionary,
  );
  const thin = wadoKaichinPlaces
    .filter((place) => !matched.includes(place))
    .map((place) => `「${surroundings[place]}」`);
  return thin.length === wadoKaichinPlaces.length
    ? `「${center}」では\nどの矢印も細いままです`
    : `「${center}」では${thin.join("")}の\n矢印が細いままです`;
}

/** 手順の間は、その手順の読みだけを打てる。`dictionary` は、入れた漢字の判定に使う。 */
export function createWadoKaichinTutorial(
  dictionary: WadoKaichinDictionary,
): WadoKaichinTutorial {
  function perform(
    { step }: WadoKaichinTutorialSituation,
    state: WadoKaichinTutorialBoardState,
    action: WadoKaichinTutorialAction,
  ): { state: WadoKaichinTutorialBoardState; outcome: TutorialMoveOutcome } {
    const ignored = { state, outcome: "ignored" } as const;
    if (action.type === "write-reading") {
      return step === null || followsReading(action.draft, step.reading)
        ? { state: { ...state, draft: action.draft }, outcome: "continued" }
        : ignored;
    }
    if (
      step !== null &&
      (!hasWritten(state.draft, step.reading) ||
        (!step.choosesKanji && action.kanji !== step.kanji))
    ) {
      return ignored;
    }
    const placed = {
      ...state,
      puzzleState: placeWadoKaichinKanji(state.puzzleState, action.kanji),
      draft: markWadoKaichinDraftUsed(state.draft),
    };
    if (step !== null) {
      return {
        state: placed,
        outcome: action.kanji === step.kanji ? "stepped" : "violated",
      };
    }
    const matchedPlaces = listWadoKaichinMatchedPlaces(
      placed.surroundings,
      action.kanji,
      dictionary,
    );
    return {
      state: placed,
      outcome: isWadoKaichinSolved(matchedPlaces) ? "solved" : "violated",
    };
  }

  return {
    intro: {
      purpose:
        "まわりの4つの漢字すべてと\n熟語になる漢字を\n硬貨の真ん中に入れるパズルです",
      goalCaption: "「日」で熟語が4つできました",
    },
    rules: [
      { id: "reading-order", label: "熟語は矢印の向きに読む" },
      { id: "match-together", label: "1つの漢字で熟語を4つ作る" },
    ],
    steps,
    freePlay: {
      headline: "4つの漢字を見比べて\nすべてと熟語になる漢字を探します",
      detail: "思いついた漢字の読みを打ちます",
    },
    completion: {
      home: {
        headline: "4つとも熟語になりました",
        detail: "本番も4つの漢字を見比べて\n漢字を1つ探します",
      },
      play: {
        headline: "4つとも熟語になりました",
        detail: "プレイ中の問題も同じルールです",
      },
    },
    start: () => ({
      surroundings: lesson,
      puzzleState: emptyWadoKaichinState,
      draft: emptyWadoKaichinReadingDraft,
    }),
    goal: () => ({
      surroundings: solved,
      puzzleState: placeWadoKaichinKanji(emptyWadoKaichinState, "日"),
      draft: emptyWadoKaichinReadingDraft,
    }),
    perform,
    describeViolation: ({ step }, state) => ({
      headline: describeThinArrows(state, dictionary),
      detail: step?.correction ?? "4つの漢字を見比べて\nほかの漢字を探します",
    }),
  };
}
