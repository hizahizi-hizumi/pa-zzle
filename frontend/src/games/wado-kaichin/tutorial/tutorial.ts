import { getKanaForms, type Kana } from "@/games/kana";
import {
  CHANGE_KANA_FORM_INPUT_LABEL,
  ERASE_BUTTON_NAME,
} from "@/games/play-vocabulary";
import { readRomaji } from "@/games/romaji";
import {
  getTutorialMessage,
  getTutorialSituation,
  type Tutorial,
  type TutorialEntry,
  type TutorialMessage,
  type TutorialMoveOutcome,
  type TutorialProgress,
  type TutorialSituation,
  type TutorialStep,
} from "@/games/tutorial";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  emptyWadoKaichinReadingDraft,
  getWadoKaichinDraftReading,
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

/** `reading` を打って `kanji` を入れる手順。`message` の補足は、読みを打ち終えるまで見せる。 */
export type WadoKaichinTutorialStep =
  TutorialStep<WadoKaichinTutorialRuleId> & {
    reading: string;
    kanji: string;
    /** 並んだ漢字のどれを押すかを、自分で決めさせるか。 */
    choosesKanji: boolean;
    /** 読みを打ち終えた後の補足。 */
    writtenDetail: string;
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
  | { type: "change-form" }
  | { type: "erase" };

export type WadoKaichinTutorialHint = {
  reading: string;
  message: TutorialMessage;
  target: WadoKaichinTutorialTarget;
};

export type WadoKaichinTutorial = Tutorial<
  WadoKaichinTutorialRuleId,
  WadoKaichinTutorialStep,
  WadoKaichinTutorialBoardState,
  WadoKaichinTutorialAction
>;

export type WadoKaichinTutorialProgress = TutorialProgress<
  WadoKaichinTutorialRuleId,
  WadoKaichinTutorialBoardState
>;

/** 「ヒント」を求めた後の段階。違う漢字を入れると `missed` になる。 */
export type WadoKaichinTutorialHintState = "asked" | "missed";

type WadoKaichinTutorialSituation = TutorialSituation<
  WadoKaichinTutorialRuleId,
  WadoKaichinTutorialStep
>;

const { lesson, practice } = wadoKaichinGuideExamples;

const firstStep: WadoKaichinTutorialStep = {
  message: {
    headline: "漢字の読みを打つと\nその読みの漢字が並びます",
    detail: "印のキーで「つき」と打ちます",
  },
  introducedRuleId: null,
  reading: "つき",
  kanji: "月",
  choosesKanji: false,
  writtenDetail: "並んだ「月」を押して真ん中に入れます",
};
const orderStep: WadoKaichinTutorialStep = {
  message: {
    headline:
      "「月曜」という熟語ができて\n「曜」の矢印が太くなりました\n次は「本」から始まる熟語を作ります",
    detail: "そのまま「ね」と打ちます",
  },
  introducedRuleId: "reading-order",
  reading: "ね",
  kanji: "音",
  choosesKanji: true,
  writtenDetail:
    "熟語は矢印の向きに読みます\n「本」から始まる熟語ができる漢字を押します",
};
const compareStep: WadoKaichinTutorialStep = {
  message: {
    headline:
      "「本音」ができて\n「本」の矢印だけが太くなりました\n次はもっと多くの熟語を作ります",
    detail: `「は」を「${CHANGE_KANA_FORM_INPUT_LABEL}」で「ば」に変えて\n「ばん」と打ちます`,
  },
  introducedRuleId: "match-together",
  reading: "ばん",
  kanji: "番",
  choosesKanji: true,
  writtenDetail:
    "並んだ漢字の中から\nまわりの4つの漢字と\nいちばん多く熟語を作れる漢字を押します",
};
const steps = [firstStep, orderStep, compareStep] as const;

/** 行を選んでから文字を押すキーで、始めの読みを打つ補足。 */
const rowKeysDetail = "上の段で行・下の段で文字を押して\n「つき」と打ちます";

/** 手を離した後に探す漢字。`readings` は、「ヒント」で伝える順に並べる。 */
const answer = { kanji: "日", readings: ["ひ", "にち"] } as const;

/** 手順と、手を離した後に自分で探す1字。 */
export const WADO_KAICHIN_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export const wadoKaichinTutorialRecap: readonly string[] = [
  "熟語は矢印の向きに読む",
  "2つの漢字が熟語になると間の矢印が太くなる",
  "4つとも熟語になればクリア",
];

/** 読みを最後まで打ってあるか。漢字を入れた後も、並んだ漢字は残る。 */
function hasWritten(draft: WadoKaichinReadingDraft, reading: string): boolean {
  return getWadoKaichinDraftReading(draft) === reading;
}

/** 終わりの字の形を変えれば、読みの途中になるか。 */
function leadsToReading(kana: string, reading: string): boolean {
  const index = kana.length - 1;
  return (
    index < 0 ||
    (kana.slice(0, index) === reading.slice(0, index) &&
      getKanaForms(kana[index]!).includes(reading[index] ?? ""))
  );
}

/** 読みの続きを打つために、次に押す所。読みから外れた字を打ってある間は null。 */
function findTypingTarget(
  { kana, used }: WadoKaichinReadingDraft,
  reading: string,
): WadoKaichinTutorialTarget | null {
  const written = used ? "" : kana;
  if (!reading.startsWith(written)) {
    return leadsToReading(written, reading) ? { type: "change-form" } : null;
  }
  const next = reading[written.length];
  return next === undefined
    ? null
    : { type: "kana", kana: getKanaForms(next)[0] ?? next };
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
  return findTypingTarget(draft, step.reading);
}

/** 手を離した後の「ヒント」。漢字は言わず、読みまでを伝える。 */
export function findWadoKaichinTutorialHint(
  { draft }: WadoKaichinTutorialBoardState,
  dictionary: WadoKaichinDictionary,
): WadoKaichinTutorialHint {
  function createHint(
    reading: string,
    detail: string,
    target: WadoKaichinTutorialTarget,
  ): WadoKaichinTutorialHint {
    return {
      reading,
      message: {
        headline: `真ん中には\n「${reading}」と読む漢字が入ります`,
        detail,
      },
      target,
    };
  }

  const written = getWadoKaichinDraftReading(draft);
  if (dictionary.listKanjiByReading(written).includes(answer.kanji)) {
    return createHint(
      written,
      "まわりの4つの漢字すべてと\n熟語になる漢字を押します",
      { type: "any-kanji" },
    );
  }
  for (const reading of answer.readings) {
    const target = findTypingTarget(draft, reading);
    if (target !== null) {
      return createHint(reading, `印のキーで「${reading}」と打ちます`, target);
    }
  }
  const [reading] = answer.readings;
  return createHint(
    reading,
    `${ERASE_BUTTON_NAME}を押して\n打った文字を1つずつ消してから\n「${reading}」と打ちます`,
    { type: "erase" },
  );
}

/** 打ちかけの英字に続けると、次に打つ字か、形を変える前のその字になるか。 */
function leadsToKana(pendingRomaji: string, kana: Kana | undefined): boolean {
  return (
    kana !== undefined &&
    [..."aiueon"].some((letter) =>
      getKanaForms(kana).includes(readRomaji(pendingRomaji, letter).kana),
    )
  );
}

function followsReading(
  draft: WadoKaichinReadingDraft,
  reading: string,
): boolean {
  return draft.pendingRomaji === ""
    ? leadsToReading(draft.kana, reading)
    : reading.startsWith(draft.kana) &&
        leadsToKana(draft.pendingRomaji, reading[draft.kana.length]);
}

/** 「ヒント」で始めに伝える読みを、続けて打っている途中か。 */
export function followsWadoKaichinTutorialHint(
  draft: WadoKaichinReadingDraft,
): boolean {
  return followsReading(draft, answer.readings[0]);
}

/** 真ん中に、前の手順で入れた漢字と違う漢字が入っているか。 */
function hasMissedKanji(
  step: WadoKaichinTutorialStep | null,
  { puzzleState }: WadoKaichinTutorialBoardState,
): boolean {
  const stepIndex =
    step === null
      ? steps.length
      : steps.findIndex(({ reading }) => reading === step.reading);
  return puzzleState.center !== (steps[stepIndex - 1]?.kanji ?? null);
}

/** 手順の補足。読みを打ち終えたら、漢字の押し方に替える。 */
function getWadoKaichinTutorialStepDetail(
  { message, reading, writtenDetail }: WadoKaichinTutorialStep,
  { draft }: WadoKaichinTutorialBoardState,
): string | null {
  return hasWritten(draft, reading) ? writtenDetail : message.detail;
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

/**
 * 手順の間は、その手順の読みだけを打てる。`dictionary` は、入れた漢字の判定に使う。
 * `usesRowKeys` は、行を選んでから文字を押すキーか。
 */
export function createWadoKaichinTutorial(
  dictionary: WadoKaichinDictionary,
  { usesRowKeys }: { usesRowKeys: boolean },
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

  function describeMissedStep(
    step: WadoKaichinTutorialStep,
    kanji: string,
    state: WadoKaichinTutorialBoardState,
  ): TutorialMessage {
    const matchedPlaces = listMatchedPlaces(state);
    const detail = getWadoKaichinTutorialStepDetail(step, state);
    if (step.reading === orderStep.reading) {
      const first = lesson.left;
      return {
        headline: `「${kanji}」では「${first}」の矢印が\n太くなりません`,
        detail:
          hasWritten(state.draft, step.reading) &&
          dictionary.isWord(kanji, first)
            ? `「${kanji}${first}」と読むと\n矢印と逆向きになります\n「${first}」から始まる熟語ができる漢字を押します`
            : detail,
      };
    }
    return {
      headline:
        matchedPlaces.length === 0
          ? describeThinArrows(kanji, matchedPlaces)
          : `「${kanji}」では\n矢印が${matchedPlaces.length}本だけ太くなりました`,
      detail,
    };
  }

  function describeViolation(
    { step }: WadoKaichinTutorialSituation,
    state: WadoKaichinTutorialBoardState,
  ): TutorialMessage {
    const kanji = state.puzzleState.center ?? "";
    if (step === null) {
      return {
        headline: describeThinArrows(kanji, listMatchedPlaces(state)),
        detail: "まわりの4つの漢字すべてと\n熟語になる漢字をもう一度探します",
      };
    }
    return state.pressedOutsideStep
      ? {
          headline: "今押した漢字は入りません\n先に印の付いた所を押します",
          detail: getWadoKaichinTutorialStepDetail(step, state),
        }
      : describeMissedStep(step, kanji, state);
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
    steps: usesRowKeys
      ? [
          {
            ...firstStep,
            message: { ...firstStep.message, detail: rowKeysDetail },
          },
          orderStep,
          compareStep,
        ]
      : steps,
    freePlay: {
      headline:
        "「番」に入れ替えると\n矢印が2本太くなりました\n次は4本とも太くなる漢字を探します",
      detail:
        "漢字を思いついたら読みを打って入れます\n小さい「ょ」や送りがなの打ち方は\n「遊び方」で見られます",
    },
    completion: {
      home: {
        headline: "4つとも熟語になりました",
        detail:
          "本番では速く解くほど高評価です\n熟語が4つそろわない漢字を入れると\n評価が少し下がります",
      },
      play: {
        headline: "4つとも熟語になりました",
        detail:
          "プレイ中の問題は速く解くほど高評価です\n熟語が4つそろわない漢字を入れると\n評価が少し下がります",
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

/** 今の一言。「ヒント」を出している間に違う漢字を入れたら、外れた所と、入る漢字の読みを並べる。 */
export function getWadoKaichinTutorialMessage(
  tutorial: WadoKaichinTutorial,
  progress: WadoKaichinTutorialProgress,
  {
    entry,
    hint,
    hintState,
  }: {
    entry: TutorialEntry;
    hint: WadoKaichinTutorialHint | null;
    hintState: WadoKaichinTutorialHintState | null;
  },
): TutorialMessage {
  const { boardState, violated } = progress;
  const missed = violated && boardState.draft.used && hintState !== "asked";
  if (hint && !missed) {
    return hint.message;
  }
  const message = getTutorialMessage(tutorial, progress, {
    entry,
    violationSettled: true,
  });
  if (hint) {
    return {
      headline: message.headline,
      detail: `真ん中には「${hint.reading}」と読む漢字が入ります`,
    };
  }
  const { step } = getTutorialSituation(tutorial, progress);
  return step === null || violated
    ? message
    : {
        headline: message.headline,
        detail: getWadoKaichinTutorialStepDetail(step, boardState),
      };
}
