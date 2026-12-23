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
  | { type: "submit"; acceptedWords: KotobaAteAcceptedWords };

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
  | { type: "exhausted" };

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
  opener: "あずかり",
  answer: "かみなり",
} as const satisfies KotobaAteProblem;

export const KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING = "雷";

const guidedWord = "みかえり";

const goalProblem = {
  opener: "わりあて",
  answer: "ひまわり",
} as const satisfies KotobaAteProblem;
const goalGuesses = ["ひがわり", goalProblem.answer] as const;

/** 問題集の答えにも最初の1語にも出ない言葉。 */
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
    detail: "印の中から橙の丸の文字を選びます",
  },
  absent: {
    headline: "暗い文字は答えに入っていません",
    detail: "印の中からまだ色の付いていない\n文字を選びます",
  },
  exact: {
    headline: "青い文字は場所も合っています",
    detail: "印の中から青い文字を選びます",
  },
} as const satisfies Record<KotobaAteTutorialRuleId, TutorialMessage>;

const readingMessage: TutorialMessage = {
  headline: "2つの言葉の色を見比べて\n1文字目の文字を決めます",
  detail: "橙の丸が2回付いた文字があります",
};

const steps: readonly KotobaAteTutorialStep[] = [
  {
    message: {
      headline: "いちばん上の最初の言葉を手がかりに\n次の言葉を入れます",
      detail: "印の「み」を押すと左から入ります",
    },
    introducedRuleId: null,
    cuedKeys: [kanaKey("み")],
    answer: kanaKey("み"),
    reasonFlaps: [],
  },
  {
    message: ruleMessages.elsewhere,
    introducedRuleId: "elsewhere",
    cuedKeys: [kanaKey("あ"), kanaKey("か"), kanaKey("り")],
    answer: kanaKey("か"),
    reasonFlaps: [{ rowIndex: 0, kanaIndex: 2 }],
  },
  {
    message: ruleMessages.absent,
    introducedRuleId: "absent",
    cuedKeys: [kanaKey("あ"), kanaKey("え"), kanaKey("か")],
    answer: kanaKey("え"),
    reasonFlaps: [
      { rowIndex: 0, kanaIndex: 0 },
      { rowIndex: 0, kanaIndex: 1 },
    ],
  },
  {
    message: ruleMessages.exact,
    introducedRuleId: "exact",
    cuedKeys: [kanaKey("あ"), kanaKey("か"), kanaKey("り")],
    answer: kanaKey("り"),
    reasonFlaps: [{ rowIndex: 0, kanaIndex: 3 }],
  },
  {
    message: {
      headline: "「決定」を押すと\n入れた言葉に色が付きます",
      detail: `決定できるのは${KOTOBA_ATE_GUESS_LIMIT}回までです`,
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
      { rowIndex: 0, kanaIndex: 2 },
      { rowIndex: 1, kanaIndex: 1 },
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
      return `${position}は青い「${kana}」です`;
  }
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
  return unused === null
    ? null
    : `橙の丸の「${unused.kana}」が\n入っていませんでした`;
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
    return move(state, handOffState, { type: "exhausted" }, "violated");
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

function performFreely(
  state: KotobaAteTutorialBoardState,
  action: KotobaAteTutorialAction,
): MoveResult {
  const { puzzleState } = state;
  switch (action.type) {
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

function describeOutsideStep(
  step: KotobaAteTutorialStep,
  state: KotobaAteTutorialBoardState,
  outsideKana: KotobaAteKana | null,
): TutorialMessage {
  const { draft } = state.puzzleState;
  const clues = listClues(listKotobaAteTutorialMarkedWords(state));
  const isSearching = step.cuedKeys.length === 0;
  const detail = isSearching
    ? "橙の丸が2回付いた文字を探します"
    : step.message.detail;
  const contradicted = findContradictedClue(clues, draft + (outsideKana ?? ""));
  if (contradicted !== null) {
    return { headline: describeContradiction(contradicted), detail };
  }
  const position = clues.find(
    ({ mark, kana }) => mark === "exact" && kana === outsideKana,
  );
  if (position !== undefined) {
    return {
      headline: `青い「${outsideKana}」は${position.flap.kanaIndex + 1}文字目です`,
      detail,
    };
  }
  return {
    headline: `先に${draft.length + 1}文字目の文字を決めます`,
    detail,
  };
}

const rejectionMessages = {
  incomplete: {
    headline: `言葉は${KOTOBA_ATE_WORD_LENGTH}文字です`,
    detail: "残りの文字も入れます",
  },
  full: {
    headline: `もう${KOTOBA_ATE_WORD_LENGTH}文字入っています`,
    detail: "「決定」か「消す」を押します",
  },
  repeated: {
    headline: "もう入れた言葉です",
    detail: "次の文字を押すと入れ直せます",
  },
  unknown: {
    headline: "辞書に無い言葉です",
    detail: "次の文字を押すと入れ直せます",
  },
} as const satisfies Record<KotobaAteDraftRejection | "full", TutorialMessage>;

function describeKotobaAteTutorialViolation(
  { step }: KotobaAteTutorialSituation,
  state: KotobaAteTutorialBoardState,
): TutorialMessage {
  const { lastMove } = state;
  if (step !== null && lastMove?.type === "outside-step") {
    return describeOutsideStep(step, state, lastMove.kana);
  }
  if (lastMove?.type === "rejected") {
    return rejectionMessages[lastMove.reason];
  }
  if (lastMove?.type === "exhausted") {
    return {
      headline: `${KOTOBA_ATE_GUESS_LIMIT}回で当てられないと終わりです`,
      detail: "「か」を入れた所から\nもう一度考えます",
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
  const contradicted = findContradictedClue(clues, draft);
  if (contradicted !== null) {
    return {
      message: {
        headline: describeContradiction(contradicted),
        detail: "「消す」を押すと最後の文字が消えます",
      },
      key: { type: "erase" },
      reasonFlaps: [contradicted.flap],
    };
  }
  if (draft.length === KOTOBA_ATE_WORD_LENGTH) {
    return {
      message: {
        headline: `${KOTOBA_ATE_WORD_LENGTH}文字そろいました`,
        detail: "「決定」を押します",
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
        detail: `${draft.length + 1}文字目に同じ文字を入れます`,
      },
      key: null,
      reasonFlaps: here.map(({ flap }) => flap),
    };
  }
  const unused = findUnusedClue(clues, draft);
  if (unused !== null) {
    return {
      message: {
        headline: `橙の丸の「${unused.kana}」も\nどこかに入ります`,
        detail: "色が付いた時と違う場所に入れます",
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
      headline: "まだ色の付いていない文字で\n言葉になるものを考えます",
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
  detail: "色の付き方に合う言葉を思い浮かべます",
};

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
    { id: "exact", label: "青い文字は場所も合っています" },
    { id: "elsewhere", label: "橙の丸の文字は別の場所に入ります" },
    { id: "absent", label: "暗い文字は答えに入っていません" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "当たりです",
      detail:
        "本番も色に合う言葉を入れていきます\n細かいルールは上の「遊び方」にあります",
    },
    play: {
      headline: "当たりです",
      detail: "プレイ中の問題も同じルールです",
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

export const _private = { problem, guidedWord, handOffState };
