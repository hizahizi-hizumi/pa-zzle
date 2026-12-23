import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  findKotobaAteDraftRejection,
  isKotobaAteExhausted,
  isKotobaAteSolved,
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteDraftRejection,
  type KotobaAteMark,
  type KotobaAteMarkedWord,
  listKotobaAteMarkedWords,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  createInitialKotobaAteState,
  type KotobaAteState,
} from "@/games/kotoba-ate/puzzle/state";
import {
  appendKotobaAteKana,
  changeLastKotobaAteKanaForm,
  clearKotobaAteDraft,
  eraseKotobaAteKana,
  submitKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/transitions";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteAcceptedWords,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

/** 色の1つずつが、教えるルールになる。 */
export type KotobaAteTutorialRuleId = KotobaAteMark;

export type KotobaAteTutorialAction =
  | { type: "kana"; kana: KotobaAteKana }
  | { type: "changeForm" }
  | { type: "erase" }
  | { type: "submit"; acceptedWords: KotobaAteAcceptedWords }
  /** 4文字入った所へ次の文字を打ち始めた。 */
  | { type: "makeRoom" }
  /** 使い切った盤面を見せ終えた。 */
  | { type: "returnToHandOff" };

export type KotobaAteTutorialFlap = { rowIndex: number; kanaIndex: number };

export type KotobaAteTutorialKey =
  | { type: "kana"; kana: KotobaAteKana }
  | { type: "erase" | "submit" };

export type KotobaAteTutorialStep = TutorialStep<KotobaAteTutorialRuleId> & {
  /** 印を付けるキー。押すキーを自分で探させる手順では空。 */
  cuedKeys: readonly KotobaAteTutorialKey[];
  answer: KotobaAteTutorialKey;
  /** その手を決める、色の付いた文字。 */
  reasonFlaps: readonly KotobaAteTutorialFlap[];
};

export type KotobaAteTutorialMove =
  | { type: "typed" | "changed"; kanaIndex: number }
  | { type: "erased" }
  | { type: "submitted" }
  /** 手順の手ではないので、盤面へ入れなかった。 */
  | { type: "outside-step"; kana: KotobaAteKana | null }
  | { type: "rejected"; reason: KotobaAteDraftRejection | "full" }
  | { type: "exhausted" }
  | { type: "returned" };

/** `moveCount` は、同じ所への合図をやり直す目印に使う。 */
export type KotobaAteTutorialBoardState = {
  problem: KotobaAteProblem;
  puzzleState: KotobaAteState;
  moveCount: number;
  lastMove: KotobaAteTutorialMove | null;
};

export type KotobaAteTutorialSituation = TutorialSituation<
  KotobaAteTutorialRuleId,
  KotobaAteTutorialStep
>;

const problem = {
  opener: "まちなか",
  answer: "かみなり",
} as const satisfies KotobaAteProblem;

export const KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING = "雷";

const guidedWord = "たかなみ";

const goalProblem = {
  opener: "わりあて",
  answer: "ひまわり",
} as const satisfies KotobaAteProblem;
const goalGuesses = ["ひがわり", goalProblem.answer] as const;

/** 問題集の答えにも最初の言葉にも出ない言葉。 */
export const KOTOBA_ATE_TUTORIAL_WORDS: readonly KotobaAteWord[] = [
  problem.opener,
  guidedWord,
  problem.answer,
  goalProblem.opener,
  ...goalGuesses,
];

function kanaKey(kana: KotobaAteKana): KotobaAteTutorialKey {
  return { type: "kana", kana };
}

const submitKey = { type: "submit" } as const satisfies KotobaAteTutorialKey;

const ruleMessages = {
  elsewhere: {
    headline: "橙の丸の文字は\n答えに入っていますが場所が違います",
    detail: "印の付いた文字から橙の丸の文字を押します",
  },
  exact: {
    headline: "青い文字は場所も合っています",
    detail: "印の付いた文字から青い文字を押します",
  },
  absent: {
    headline: "暗い文字は答えに入っていません",
    detail: "印の付いた文字から\nまだ出ていない文字を押します",
  },
} as const satisfies Record<KotobaAteTutorialRuleId, TutorialMessage>;

const readingMessage = {
  headline: "2つの言葉の色を見比べて\n1文字目に入る文字を探します",
  detail: "入る場所が1つだけ残る\n橙の丸の文字を押します",
} as const satisfies TutorialMessage;

const steps: readonly KotobaAteTutorialStep[] = [
  {
    message: {
      headline: "いちばん上の最初の言葉を手がかりに\n次の言葉を入れます",
      detail: "印の「た」を押すと1文字目に入ります",
    },
    introducedRuleId: null,
    cuedKeys: [kanaKey("た")],
    answer: kanaKey("た"),
    reasonFlaps: [],
  },
  {
    message: ruleMessages.elsewhere,
    introducedRuleId: "elsewhere",
    cuedKeys: [kanaKey("ま"), kanaKey("か"), kanaKey("な")],
    answer: kanaKey("か"),
    reasonFlaps: [{ rowIndex: 0, kanaIndex: 3 }],
  },
  {
    message: ruleMessages.exact,
    introducedRuleId: "exact",
    cuedKeys: [kanaKey("ま"), kanaKey("か"), kanaKey("な")],
    answer: kanaKey("な"),
    reasonFlaps: [{ rowIndex: 0, kanaIndex: 2 }],
  },
  {
    message: ruleMessages.absent,
    introducedRuleId: "absent",
    cuedKeys: [kanaKey("ま"), kanaKey("か"), kanaKey("み")],
    answer: kanaKey("み"),
    reasonFlaps: [
      { rowIndex: 0, kanaIndex: 0 },
      { rowIndex: 0, kanaIndex: 1 },
    ],
  },
  {
    message: {
      headline: "「決定」を押すと\n入れた言葉に色が付きます",
      detail: `${KOTOBA_ATE_GUESS_LIMIT}回まで決定できます`,
    },
    introducedRuleId: null,
    cuedKeys: [submitKey],
    answer: submitKey,
    reasonFlaps: [],
  },
  {
    message: readingMessage,
    introducedRuleId: null,
    cuedKeys: [],
    answer: kanaKey("か"),
    reasonFlaps: [
      { rowIndex: 0, kanaIndex: 3 },
      { rowIndex: 1, kanaIndex: 1 },
      { rowIndex: 1, kanaIndex: 2 },
      { rowIndex: 1, kanaIndex: 3 },
    ],
  },
];

const handOffState: KotobaAteState = { guesses: [guidedWord], draft: "か" };

export function listKotobaAteTutorialMarkedWords({
  problem: words,
  puzzleState,
}: KotobaAteTutorialBoardState): KotobaAteMarkedWord[] {
  return listKotobaAteMarkedWords(words, puzzleState);
}

type KotobaAteClue = {
  mark: KotobaAteMark;
  kana: KotobaAteKana;
  flap: KotobaAteTutorialFlap;
};

function listClues(markedWords: readonly KotobaAteMarkedWord[]) {
  const bestMarks = collectKotobaAteKanaMarks(markedWords);
  return markedWords.flatMap(({ word, marks }, rowIndex) =>
    Array.from(word, (kana, kanaIndex): KotobaAteClue | null => {
      const mark = marks[kanaIndex]!;
      // 答えにある数より多く入れた文字は、暗くても答えに入っている。
      return mark === "absent" && bestMarks.get(kana) !== "absent"
        ? null
        : { mark, kana, flap: { rowIndex, kanaIndex } };
    }).filter((clue) => clue !== null),
  );
}

function contradicts(
  { mark, kana, flap: { kanaIndex } }: KotobaAteClue,
  word: string,
): boolean {
  switch (mark) {
    case "absent":
      return word.includes(kana);
    case "elsewhere":
      return word[kanaIndex] === kana;
    case "exact":
      return kanaIndex < word.length && word[kanaIndex] !== kana;
  }
}

function findContradictedClue(
  clues: readonly KotobaAteClue[],
  word: string,
): KotobaAteClue | null {
  return clues.find((clue) => contradicts(clue, word)) ?? null;
}

function findUnusedClue(
  clues: readonly KotobaAteClue[],
  word: string,
): KotobaAteClue | null {
  return (
    clues.find(
      ({ mark, kana }) => mark === "elsewhere" && !word.includes(kana),
    ) ?? null
  );
}

/** 色から見て、その文字がまだ入りうる場所。 */
function listOpenPositions(
  clues: readonly KotobaAteClue[],
  kana: KotobaAteKana,
  draft: string,
): number[] {
  return Array.from(
    { length: KOTOBA_ATE_WORD_LENGTH },
    (_, position) => position,
  ).filter(
    (position) =>
      position >= draft.length &&
      !clues.some(
        ({ mark, kana: marked, flap }) =>
          flap.kanaIndex === position &&
          (mark === "exact" || (mark === "elsewhere" && marked === kana)),
      ),
  );
}

function listSameClueFlaps(
  clues: readonly KotobaAteClue[],
  { mark, kana, flap: { kanaIndex } }: KotobaAteClue,
): KotobaAteTutorialFlap[] {
  return clues
    .filter(
      (clue) =>
        clue.mark === mark &&
        clue.kana === kana &&
        (mark === "absent" || clue.flap.kanaIndex === kanaIndex),
    )
    .map(({ flap }) => flap);
}

function describeContradiction({
  mark,
  kana,
  flap: { kanaIndex },
}: KotobaAteClue): string {
  const position = `${kanaIndex + 1}文字目`;
  switch (mark) {
    case "absent":
      return `「${kana}」は暗いので\n答えに入っていません`;
    case "elsewhere":
      return `「${kana}」は橙の丸なので\n${position}ではありません`;
    case "exact":
      return `${position}には\n青い「${kana}」が入ります`;
  }
}

function describeUnused({ kana }: KotobaAteClue): string {
  return `橙の丸の「${kana}」も\n答えのどこかに入ります`;
}

/** 決定した言葉が、その前までに付いていた色に合わないわけ。 */
function describeSubmittedContradiction(
  state: KotobaAteTutorialBoardState,
): string | null {
  const markedWords = listKotobaAteTutorialMarkedWords(state);
  const submitted = markedWords.at(-1);
  if (submitted === undefined) {
    return null;
  }
  const clues = listClues(markedWords.slice(0, -1));
  const contradicted = findContradictedClue(clues, submitted.word);
  if (contradicted !== null) {
    return describeContradiction(contradicted);
  }
  const unused = findUnusedClue(clues, submitted.word);
  return unused === null ? null : describeUnused(unused);
}

function isSameKey(
  key: KotobaAteTutorialKey,
  action: KotobaAteTutorialAction,
): boolean {
  return key.type === "kana"
    ? action.type === "kana" && action.kana === key.kana
    : action.type === key.type;
}

type MoveResult = {
  state: KotobaAteTutorialBoardState;
  outcome: TutorialMoveOutcome;
};

function move(
  state: KotobaAteTutorialBoardState,
  puzzleState: KotobaAteState,
  lastMove: KotobaAteTutorialMove,
  outcome: TutorialMoveOutcome,
): MoveResult {
  return {
    state: {
      ...state,
      puzzleState,
      lastMove,
      moveCount: state.moveCount + 1,
    },
    outcome,
  };
}

function reject(
  state: KotobaAteTutorialBoardState,
  reason: KotobaAteDraftRejection | "full",
): MoveResult {
  return move(
    state,
    state.puzzleState,
    { type: "rejected", reason },
    "violated",
  );
}

export function isKotobaAteTutorialDraftReplaceable({
  lastMove,
}: KotobaAteTutorialBoardState): boolean {
  return (
    lastMove?.type === "rejected" &&
    (lastMove.reason === "unknown" || lastMove.reason === "repeated")
  );
}

function typeKana(
  state: KotobaAteTutorialBoardState,
  kana: KotobaAteKana,
): MoveResult {
  const full = state.puzzleState.draft.length >= KOTOBA_ATE_WORD_LENGTH;
  if (full && !isKotobaAteTutorialDraftReplaceable(state)) {
    return reject(state, "full");
  }
  const puzzleState = appendKotobaAteKana(
    full ? clearKotobaAteDraft(state.puzzleState) : state.puzzleState,
    kana,
  );
  return move(
    state,
    puzzleState,
    { type: "typed", kanaIndex: puzzleState.draft.length - 1 },
    "continued",
  );
}

function submit(
  state: KotobaAteTutorialBoardState,
  acceptedWords: KotobaAteAcceptedWords,
): MoveResult {
  const rejection = findKotobaAteDraftRejection(
    state.problem,
    state.puzzleState,
    acceptedWords,
  );
  if (rejection !== null) {
    return reject(state, rejection);
  }
  const puzzleState = submitKotobaAteDraft(state.puzzleState);
  if (isKotobaAteSolved(state.problem, puzzleState)) {
    return move(state, puzzleState, { type: "submitted" }, "solved");
  }
  if (isKotobaAteExhausted(state.problem, puzzleState)) {
    return move(state, puzzleState, { type: "exhausted" }, "violated");
  }
  const submitted = move(
    state,
    puzzleState,
    { type: "submitted" },
    "continued",
  );
  return describeSubmittedContradiction(submitted.state) === null
    ? submitted
    : { ...submitted, outcome: "violated" };
}

function makeRoom(state: KotobaAteTutorialBoardState): MoveResult {
  if (state.puzzleState.draft.length < KOTOBA_ATE_WORD_LENGTH) {
    return { state, outcome: "ignored" };
  }
  return isKotobaAteTutorialDraftReplaceable(state)
    ? move(
        state,
        clearKotobaAteDraft(state.puzzleState),
        { type: "erased" },
        "continued",
      )
    : reject(state, "full");
}

function performFreely(
  state: KotobaAteTutorialBoardState,
  action: KotobaAteTutorialAction,
): MoveResult {
  const { puzzleState } = state;
  if (state.lastMove?.type === "exhausted") {
    return action.type === "returnToHandOff"
      ? move(state, handOffState, { type: "returned" }, "violated")
      : { state, outcome: "ignored" };
  }
  switch (action.type) {
    case "returnToHandOff":
      return { state, outcome: "ignored" };
    case "makeRoom":
      return makeRoom(state);
    case "kana":
      return typeKana(state, action.kana);
    case "submit":
      return submit(state, action.acceptedWords);
    case "changeForm": {
      const next = changeLastKotobaAteKanaForm(puzzleState);
      return next === puzzleState
        ? { state, outcome: "ignored" }
        : move(
            state,
            next,
            { type: "changed", kanaIndex: next.draft.length - 1 },
            "continued",
          );
    }
    case "erase": {
      const next = eraseKotobaAteKana(puzzleState);
      return next === puzzleState
        ? { state, outcome: "ignored" }
        : move(state, next, { type: "erased" }, "continued");
    }
  }
}

function performKotobaAteTutorialAction(
  { step }: KotobaAteTutorialSituation,
  state: KotobaAteTutorialBoardState,
  action: KotobaAteTutorialAction,
): MoveResult {
  if (step === null) {
    return performFreely(state, action);
  }
  if (isSameKey(step.answer, action)) {
    return { ...performFreely(state, action), outcome: "stepped" };
  }
  if (action.type === "makeRoom" || action.type === "returnToHandOff") {
    return { state, outcome: "ignored" };
  }
  const isCued = step.cuedKeys.some((key) => isSameKey(key, action));
  return step.cuedKeys.length > 0 && !isCued
    ? { state, outcome: "ignored" }
    : move(
        state,
        state.puzzleState,
        {
          type: "outside-step",
          kana: action.type === "kana" ? action.kana : null,
        },
        "violated",
      );
}

const markLabels = {
  exact: "青い文字",
  elsewhere: "橙の丸の文字",
  absent: "暗い文字",
} as const satisfies Record<KotobaAteMark, string>;

function describeOutsideStep(
  step: KotobaAteTutorialStep,
  earnedRuleIds: readonly KotobaAteTutorialRuleId[],
  state: KotobaAteTutorialBoardState,
  outsideKana: KotobaAteKana | null,
): TutorialMessage {
  const { draft } = state.puzzleState;
  const { detail } = step.message;
  // まだ伝えていないルールを、わけに使わない。
  const clues = listClues(listKotobaAteTutorialMarkedWords(state)).filter(
    ({ mark }) => earnedRuleIds.includes(mark),
  );
  if (outsideKana === null) {
    return { headline: `先に${draft.length + 1}文字目を入れます`, detail };
  }
  const contradicted = findContradictedClue(clues, draft + outsideKana);
  if (contradicted !== null) {
    return { headline: describeContradiction(contradicted), detail };
  }
  if (step.introducedRuleId !== null) {
    return {
      headline: `「${outsideKana}」は\n${markLabels[step.introducedRuleId]}ではありません`,
      detail,
    };
  }
  const exact = clues.find(
    ({ mark, kana }) => mark === "exact" && kana === outsideKana,
  );
  if (exact !== undefined) {
    return { headline: describeContradiction(exact), detail };
  }
  const otherPosition = clues.some(({ kana }) => kana === outsideKana)
    ? listOpenPositions(clues, outsideKana, draft).find(
        (position) => position !== draft.length,
      )
    : undefined;
  return {
    headline:
      otherPosition === undefined
        ? `「${outsideKana}」が入るかは\nまだ分かりません`
        : `「${outsideKana}」は\n${otherPosition + 1}文字目に入ることもあります`,
    detail,
  };
}

const rejectionMessages = {
  incomplete: {
    headline: `まだ${KOTOBA_ATE_WORD_LENGTH}文字に足りません`,
    detail: "残りの文字を入れて「決定」を押します",
  },
  full: {
    headline: `もう${KOTOBA_ATE_WORD_LENGTH}文字入っています`,
    detail: "直すときは「消す」を押すと\n最後の文字が消えます",
  },
  repeated: {
    headline: "もう入れた言葉です",
    detail: "文字のキーを押すと\n1文字目から入れ直せます",
  },
  unknown: {
    headline: "辞書に無い言葉です",
    detail: "文字のキーを押すと\n1文字目から入れ直せます",
  },
} as const satisfies Record<KotobaAteDraftRejection | "full", TutorialMessage>;

function describeKotobaAteTutorialViolation(
  { step, earnedRuleIds }: KotobaAteTutorialSituation,
  state: KotobaAteTutorialBoardState,
): TutorialMessage {
  const { lastMove } = state;
  if (step !== null && lastMove?.type === "outside-step") {
    return describeOutsideStep(step, earnedRuleIds, state, lastMove.kana);
  }
  if (lastMove?.type === "rejected") {
    return rejectionMessages[lastMove.reason];
  }
  if (lastMove?.type === "exhausted" || lastMove?.type === "returned") {
    return {
      headline: `${KOTOBA_ATE_GUESS_LIMIT}回で当てられないと\n「回数切れ」で終わります`,
      detail: "「か」を入れた所からやり直します",
    };
  }
  return {
    headline: describeSubmittedContradiction(state) ?? freePlay.headline,
    detail: "色に合う言葉をもう一度考えます",
  };
}

export type KotobaAteTutorialHint = {
  message: TutorialMessage;
  key: KotobaAteTutorialKey | null;
  reasonFlaps: readonly KotobaAteTutorialFlap[];
};

/** 次に見る色を示す。入れる文字そのものは、色から決まるときも言わない。 */
export function findKotobaAteTutorialHint(
  state: KotobaAteTutorialBoardState,
): KotobaAteTutorialHint {
  const { draft } = state.puzzleState;
  const clues = listClues(listKotobaAteTutorialMarkedWords(state));
  const erase = {
    detail: "「消す」を押すと最後の文字が消えます",
    key: { type: "erase" },
  } as const;
  const contradicted = findContradictedClue(clues, draft);
  if (contradicted !== null) {
    return {
      message: {
        headline: describeContradiction(contradicted),
        detail: erase.detail,
      },
      key: erase.key,
      reasonFlaps: listSameClueFlaps(clues, contradicted),
    };
  }
  const unused = findUnusedClue(clues, draft);
  if (draft.length === KOTOBA_ATE_WORD_LENGTH) {
    if (unused !== null) {
      return {
        message: { headline: describeUnused(unused), detail: erase.detail },
        key: erase.key,
        reasonFlaps: listSameClueFlaps(clues, unused),
      };
    }
    // 断られた言葉をもう一度決定させない。
    if (isKotobaAteTutorialDraftReplaceable(state)) {
      return {
        message: {
          headline: "この言葉は決定できません",
          detail: erase.detail,
        },
        key: erase.key,
        reasonFlaps: [],
      };
    }
    return {
      message: {
        headline: `${KOTOBA_ATE_WORD_LENGTH}文字そろいました`,
        detail: "「決定」を押すと言葉に色が付きます",
      },
      key: submitKey,
      reasonFlaps: [],
    };
  }
  const here = clues.filter(
    ({ mark, flap }) => mark === "exact" && flap.kanaIndex === draft.length,
  );
  if (here.length > 0) {
    return {
      message: {
        headline: "青い文字は場所も合っています",
        detail: `上の言葉の青い文字を\n${draft.length + 1}文字目にも入れます`,
      },
      key: null,
      reasonFlaps: here.map(({ flap }) => flap),
    };
  }
  if (unused !== null) {
    return {
      message: {
        headline: describeUnused(unused),
        detail: "橙の丸が付いた所とは\n違う場所に入れます",
      },
      key: null,
      reasonFlaps: clues
        .filter(
          ({ mark, kana }) => mark === "elsewhere" && kana === unused.kana,
        )
        .map(({ flap }) => flap),
    };
  }
  return {
    message: {
      headline: "まだ出ていない文字を足して\n色に合う言葉を考えます",
      detail: "暗い文字は答えに入っていません",
    },
    key: null,
    reasonFlaps: clues
      .filter(({ mark }) => mark === "absent")
      .map(({ flap }) => flap),
  };
}

export const KOTOBA_ATE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const freePlay: TutorialMessage = {
  headline: "残りの文字を入れて\n答えを当ててみましょう",
  detail: "色に合う言葉を考えます",
};

/** 手を離した所では、最後の手順の文字が決まったわけを添える。 */
export function describeKotobaAteTutorialFreePlay({
  puzzleState: { guesses, draft },
}: KotobaAteTutorialBoardState): TutorialMessage {
  return guesses.length === handOffState.guesses.length &&
    draft === handOffState.draft
    ? {
        ...freePlay,
        detail:
          "「か」は橙の丸の付いた2・4文字目と\n青い「な」の3文字目に入らないので\n1文字目です",
      }
    : freePlay;
}

export const kotobaAteTutorial: Tutorial<
  KotobaAteTutorialRuleId,
  KotobaAteTutorialStep,
  KotobaAteTutorialBoardState,
  KotobaAteTutorialAction
> = {
  intro: {
    purpose: `隠れている${KOTOBA_ATE_WORD_LENGTH}文字の言葉を\n${KOTOBA_ATE_GUESS_LIMIT}回以内に当てるパズルです`,
    goalCaption: "全ての文字が青くなると当たりです",
  },
  rules: [
    { id: "elsewhere", label: "橙の丸の文字は違う場所に入ります" },
    { id: "exact", label: "青い文字は場所も合っています" },
    { id: "absent", label: "暗い文字は答えに入っていません" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "当たりです",
      detail:
        "本番でも同じように当てます\n「が」の入れ方や細かいルールは\n上の「遊び方」で見られます",
    },
    play: {
      headline: "当たりです",
      detail:
        "プレイ中の問題も同じように当てます\n「が」の入れ方や細かいルールは\n上の「遊び方」で見られます",
    },
  },
  start: () => ({
    problem,
    puzzleState: createInitialKotobaAteState(),
    moveCount: 0,
    lastMove: null,
  }),
  goal: () => ({
    problem: goalProblem,
    puzzleState: { guesses: goalGuesses, draft: "" },
    moveCount: 0,
    lastMove: null,
  }),
  perform: performKotobaAteTutorialAction,
  describeViolation: describeKotobaAteTutorialViolation,
};

export const _private = {
  problem,
  guidedWord,
  handOffState,
  listClues,
  listOpenPositions,
  contradicts,
};
