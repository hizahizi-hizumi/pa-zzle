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
  type WadoKaichinPlace,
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
  };

export type WadoKaichinTutorialBoardState = {
  surroundings: WadoKaichinSurroundings;
  puzzleState: WadoKaichinState;
  draft: WadoKaichinReadingDraft;
  /** 直前に、手順で示していない漢字を押したか。押しても硬貨には入れない。 */
  pressedOutsideStep: boolean;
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

const { lesson, practice } = wadoKaichinGuideExamples;

const steps: readonly [
  WadoKaichinTutorialStep,
  WadoKaichinTutorialStep,
  WadoKaichinTutorialStep,
] = [
  {
    message: {
      headline: "漢字の読みを打つと\nその読みの漢字が並びます",
      detail:
        "印のキーで「つき」と打って\n並んだ「月」を押して真ん中に入れます",
    },
    introducedRuleId: null,
    reading: "つき",
    kanji: "月",
    choosesKanji: false,
  },
  {
    message: {
      headline:
        "「月曜」という熟語ができて\n「月」と「曜」の間の矢印が\n太くなりました",
      detail:
        "熟語は矢印の向きに読みます\n「ね」と打って\n「本」から始まる熟語を作ります",
    },
    introducedRuleId: "reading-order",
    reading: "ね",
    kanji: "音",
    choosesKanji: true,
  },
  {
    message: {
      headline: "「音」に入れ替えると\n「本」の矢印だけが太くなりました",
      detail:
        "「け」と打って\nまわりの4つの漢字を見比べて\n矢印がいちばん多く太くなる漢字を押します",
    },
    introducedRuleId: "match-together",
    reading: "け",
    kanji: "気",
    choosesKanji: true,
  },
];
const [, orderStep, compareStep] = steps;

/** 手を離した後に探す漢字の読み。 */
const ANSWER_READING = "ひ";

/** 手順と、手を離した後に自分で探す1字。 */
export const WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export const wadoKaichinTutorialRecap: readonly string[] = [
  "熟語は矢印の向きに読む",
  "2つの漢字が熟語になると間の矢印が太くなる",
  "4つとも熟語になればクリア",
  "濁る音・送りがなの打ち方は「遊び方」へ",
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
  const headline = `真ん中には\n「${ANSWER_READING}」と読む漢字が入ります`;
  if (hasWritten(draft, ANSWER_READING)) {
    return {
      message: {
        headline,
        detail: "まわりの4つの漢字すべてと\n熟語になる漢字を押します",
      },
      target: { type: "any-kanji" },
    };
  }
  const nextKana = findNextKana(draft, ANSWER_READING);
  return nextKana === null
    ? {
        message: {
          headline,
          detail: `${ERASE_BUTTON_NAME}を押して\n打った文字を1つずつ消します`,
        },
        target: { type: "erase" },
      }
    : {
        message: {
          headline,
          detail: `印のキーで「${ANSWER_READING}」と打ちます`,
        },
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
  return followsReading(draft, ANSWER_READING);
}

/** 真ん中に、前の手順で入れた漢字と違う漢字が入っているか。 */
function hasMissedKanji(
  step: WadoKaichinTutorialStep | null,
  { puzzleState }: WadoKaichinTutorialBoardState,
): boolean {
  const stepIndex = step === null ? steps.length : steps.indexOf(step);
  return puzzleState.center !== (steps[stepIndex - 1]?.kanji ?? null);
}

function describeMissedOrder(
  kanji: string,
  dictionary: WadoKaichinDictionary,
): TutorialMessage {
  const first = lesson.left;
  const rule = dictionary.isWord(kanji, first)
    ? `「${kanji}${first}」は矢印と逆向きです`
    : "熟語は矢印の向きに読みます";
  return {
    headline: `「${kanji}」では「${first}」の矢印が\n太くなりません`,
    detail: `${rule}\n「${first}」から始まる熟語を作ります`,
  };
}

/** 真ん中の漢字では太くならない矢印を、つながる漢字で言う。 */
function describeThinArrows(
  kanji: string,
  matchedPlaces: readonly WadoKaichinPlace[],
): string {
  const thin = wadoKaichinPlaces
    .filter((place) => !matchedPlaces.includes(place))
    .map((place) => `「${lesson[place]}」`);
  return thin.length === wadoKaichinPlaces.length
    ? `「${kanji}」では\nどの矢印も太くなりません`
    : `「${kanji}」では${thin.join("")}の\n矢印が太くなりません`;
}

/** 手順の間は、その手順の読みだけを打てる。`dictionary` は、入れた漢字の判定に使う。 */
export function createWadoKaichinTutorial(
  dictionary: WadoKaichinDictionary,
): WadoKaichinTutorial {
  function listMatchedPlaces({
    surroundings,
    puzzleState,
  }: WadoKaichinTutorialBoardState): readonly WadoKaichinPlace[] {
    return listWadoKaichinMatchedPlaces(
      surroundings,
      puzzleState.center,
      dictionary,
    );
  }

  function perform(
    { step }: WadoKaichinTutorialSituation,
    state: WadoKaichinTutorialBoardState,
    action: WadoKaichinTutorialAction,
  ): { state: WadoKaichinTutorialBoardState; outcome: TutorialMoveOutcome } {
    if (action.type === "write-reading") {
      const written = {
        ...state,
        draft: action.draft,
        pressedOutsideStep: false,
      };
      if (step !== null && !followsReading(action.draft, step.reading)) {
        return { state, outcome: "ignored" };
      }
      // 外れた漢字が入っている間は、次の読みを打っても、その漢字に合う一言を残す。
      return {
        state: written,
        outcome: hasMissedKanji(step, state) ? "violated" : "continued",
      };
    }
    if (
      step !== null &&
      (!hasWritten(state.draft, step.reading) ||
        (!step.choosesKanji && action.kanji !== step.kanji))
    ) {
      return {
        state: { ...state, pressedOutsideStep: true },
        outcome: "violated",
      };
    }
    const placed = {
      ...state,
      puzzleState: placeWadoKaichinKanji(state.puzzleState, action.kanji),
      draft: markWadoKaichinDraftUsed(state.draft),
      pressedOutsideStep: false,
    };
    if (step !== null) {
      return {
        state: placed,
        outcome: action.kanji === step.kanji ? "stepped" : "violated",
      };
    }
    return {
      state: placed,
      outcome: isWadoKaichinSolved(listMatchedPlaces(placed))
        ? "solved"
        : "violated",
    };
  }

  function describeViolation(
    { step }: WadoKaichinTutorialSituation,
    state: WadoKaichinTutorialBoardState,
  ): TutorialMessage {
    if (state.pressedOutsideStep && step !== null) {
      return {
        headline: "今は印の付いた所を押します",
        detail: step.message.detail,
      };
    }
    const kanji = state.puzzleState.center ?? "";
    const matchedPlaces = listMatchedPlaces(state);
    if (step === orderStep) {
      return describeMissedOrder(kanji, dictionary);
    }
    if (step === compareStep) {
      return {
        headline:
          matchedPlaces.length === 0
            ? describeThinArrows(kanji, matchedPlaces)
            : `「${kanji}」で太くなる矢印は\n${matchedPlaces.length}本です`,
        detail: "並んだ中に\nもっと多くの矢印が太くなる漢字があります",
      };
    }
    return {
      headline: describeThinArrows(kanji, matchedPlaces),
      detail: "まわりの4つの漢字すべてと\n熟語になる漢字をもう一度探します",
    };
  }

  return {
    intro: {
      purpose:
        "まわりの4つの漢字すべてと\n熟語になる漢字を\n硬貨の真ん中に入れるパズルです",
      goalCaption:
        "「生」を入れて「人生」「学生」\n「生命」「生物」ができました",
    },
    rules: [
      { id: "reading-order", label: "熟語は矢印の向きに読む" },
      { id: "match-together", label: "1つの漢字で熟語を4つ作る" },
    ],
    steps,
    freePlay: {
      headline: "「気」では「曜」の矢印だけが\n太くなりません",
      detail:
        "思いついた漢字の読みを打って\nまわりの4つの漢字すべてと\n熟語になる漢字を入れます",
    },
    completion: {
      home: {
        headline: "4つとも熟語になりました",
        detail: "本番は合わない漢字を\n入れないほど高評価です",
      },
      play: {
        headline: "4つとも熟語になりました",
        detail: "プレイ中の問題は合わない漢字を\n入れないほど高評価です",
      },
    },
    start: () => ({
      surroundings: lesson,
      puzzleState: emptyWadoKaichinState,
      draft: emptyWadoKaichinReadingDraft,
      pressedOutsideStep: false,
    }),
    goal: () => ({
      surroundings: practice,
      puzzleState: placeWadoKaichinKanji(emptyWadoKaichinState, "生"),
      draft: emptyWadoKaichinReadingDraft,
      pressedOutsideStep: false,
    }),
    perform,
    describeViolation,
  };
}
