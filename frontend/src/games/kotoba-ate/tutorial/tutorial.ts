import { kotobaAteTutorialExamples } from "@/games/kotoba-ate/problem/guide-examples";
import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import {
  countKotobaAteDraftRoom,
  createKotobaAteDraft,
  findKotobaAteDraftCursor,
  findKotobaAteEditableIndex,
  findNewlyPassedKotobaAteIndex,
  type KotobaAteDraft,
  type KotobaAteKanaSource,
  type KotobaAteSlots,
  kotobaAteSlotIndexes,
  readKotobaAteDraftSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  findKotobaAteDraftRejection,
  isKotobaAteExhausted,
  isKotobaAteSolved,
  isReplaceableKotobaAteDraftRejection,
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteDraftRejection,
  type KotobaAteMark,
  type KotobaAteMarkedWord,
  type KotobaAteReplaceableDraftRejection,
  listKotobaAteKnownKana,
  listKotobaAteMarkedWords,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  createInitialKotobaAteState,
  type KotobaAteState,
} from "@/games/kotoba-ate/puzzle/state";
import {
  changeKotobaAteKanaForm,
  chooseKotobaAteSlot,
  clearKotobaAteDraft,
  eraseKotobaAteKana,
  placeKotobaAteKana,
  submitKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/transitions";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteAcceptedWords,
} from "@/games/kotoba-ate/puzzle/word";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

/** 印の1つずつが、教えるルールになる。 */
export type KotobaAteTutorialRuleId = KotobaAteMark;

export type KotobaAteTutorialAction =
  | { type: "kana"; kana: KotobaAteKana; source: KotobaAteKanaSource }
  | { type: "changeForm" }
  | { type: "erase" }
  | { type: "chooseSlot"; index: number }
  | { type: "submit"; acceptedWords: KotobaAteAcceptedWords }
  /** 文字にならないローマ字が残ったまま決定した。 */
  | { type: "submitUnfinished" }
  /** 4文字入った所へ次の文字を打ち始めた。 */
  | { type: "makeRoom" }
  /** 使い切った盤面を見せ終えた。 */
  | { type: "returnToHandOff" };

export type KotobaAteTutorialPlace = { rowIndex: number; kanaIndex: number };

export type KotobaAteTutorialKey =
  | { type: "kana"; kana: KotobaAteKana }
  | { type: "erase" | "submit" };

export type KotobaAteTutorialStep = TutorialStep<KotobaAteTutorialRuleId> & {
  /** 印を付けるキー。押すキーを自分で探させる手順では空。 */
  cuedKeys: readonly KotobaAteTutorialKey[];
  answer: KotobaAteTutorialKey;
  /** 答えの文字のキーが、まだ選んでいない行にある間の補足。 */
  rowDetail?: string;
  /** その手を決める、印の付いた文字。 */
  reasonPlaces: readonly KotobaAteTutorialPlace[];
};

export type KotobaAteTutorialMove =
  | { type: "typed"; kanaIndex: number; passed: boolean }
  | { type: "changed" | "erased" }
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

const { problem, guess: guidedWord } = kotobaAteTutorialExamples.lesson;

export const KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING = "雷";

const { problem: goalProblem, guess: goalGuess } =
  kotobaAteTutorialExamples.goal;
const goalGuesses = [goalGuess, goalProblem.answer] as const;

function kanaKey(kana: KotobaAteKana): KotobaAteTutorialKey {
  return { type: "kana", kana };
}

const submitKey = { type: "submit" } as const satisfies KotobaAteTutorialKey;

const ruleMessages = {
  exact: {
    headline: "最初の言葉の濃い文字は\n場所も合っているので残ります",
    detail: "印の「た」を押すと1文字目に入ります",
  },
  elsewhere: {
    headline: "丸で囲まれた文字は\n答えに入っていますが場所が違います",
    detail: "丸で囲まれた文字を押して\n2文字目に入れます",
  },
  absent: {
    headline: "薄い文字は答えに入っていません",
    detail: "印の付いた文字のうち\nまだ出ていない文字を押して4文字目に入れます",
  },
} as const satisfies Record<KotobaAteTutorialRuleId, TutorialMessage>;

const readingMessage = {
  headline: "上の2つの言葉を見比べて\n1文字目に入る文字を探します",
  detail: "丸で囲まれた文字のうち\n1文字目にしか入らない文字を押します",
} as const satisfies TutorialMessage;

const steps: readonly KotobaAteTutorialStep[] = [
  {
    message: ruleMessages.exact,
    introducedRuleId: "exact",
    cuedKeys: [kanaKey("た")],
    answer: kanaKey("た"),
    rowDetail: "上の段の「た」を押すと\n下の段にた行の文字が並びます",
    reasonPlaces: [{ rowIndex: 0, kanaIndex: 2 }],
  },
  {
    message: ruleMessages.elsewhere,
    introducedRuleId: "elsewhere",
    cuedKeys: [kanaKey("ま"), kanaKey("か"), kanaKey("な")],
    answer: kanaKey("か"),
    rowDetail: "丸で囲まれた文字を見て\n上の段でその文字の行を押します",
    reasonPlaces: [{ rowIndex: 0, kanaIndex: 3 }],
  },
  {
    message: ruleMessages.absent,
    introducedRuleId: "absent",
    cuedKeys: [kanaKey("ま"), kanaKey("か"), kanaKey("み")],
    answer: kanaKey("み"),
    rowDetail: "上の段の「ま」を押すと\n4文字目に入れる文字が下の段に並びます",
    reasonPlaces: [
      { rowIndex: 0, kanaIndex: 0 },
      { rowIndex: 0, kanaIndex: 1 },
    ],
  },
  {
    message: {
      headline: "「決定」を押すと\n答えに入っている文字が分かります",
      detail: `${KOTOBA_ATE_GUESS_LIMIT}回まで決定できます`,
    },
    introducedRuleId: null,
    cuedKeys: [submitKey],
    answer: submitKey,
    reasonPlaces: [],
  },
  {
    message: readingMessage,
    introducedRuleId: null,
    cuedKeys: [],
    answer: kanaKey("か"),
    reasonPlaces: [
      { rowIndex: 0, kanaIndex: 3 },
      { rowIndex: 1, kanaIndex: 1 },
      { rowIndex: 1, kanaIndex: 2 },
      { rowIndex: 1, kanaIndex: 3 },
    ],
  },
];

const handOffState: KotobaAteState = {
  guesses: [guidedWord],
  draft: createKotobaAteDraft("か"),
};

export function listKotobaAteTutorialMarkedWords({
  problem: words,
  puzzleState,
}: KotobaAteTutorialBoardState): KotobaAteMarkedWord[] {
  return listKotobaAteMarkedWords(words, puzzleState);
}

type KotobaAteTutorialInput = {
  /** 場所まで分かった文字を補った、今の言葉。 */
  slots: KotobaAteSlots;
  cursor: number | null;
  room: number;
};

function readInput(state: KotobaAteTutorialBoardState): KotobaAteTutorialInput {
  const { draft } = state.puzzleState;
  const knownKana = listKotobaAteKnownKana(
    listKotobaAteTutorialMarkedWords(state),
  );
  return {
    slots: readKotobaAteDraftSlots(draft, knownKana),
    cursor: findKotobaAteDraftCursor(draft, knownKana),
    room: countKotobaAteDraftRoom(draft, knownKana),
  };
}

type KotobaAteClue = {
  mark: KotobaAteMark;
  kana: KotobaAteKana;
  place: KotobaAteTutorialPlace;
};

function listClues(markedWords: readonly KotobaAteMarkedWord[]) {
  const bestMarks = collectKotobaAteKanaMarks(markedWords);
  return markedWords.flatMap(({ word, marks }, rowIndex) =>
    Array.from(word, (kana, kanaIndex): KotobaAteClue | null => {
      const mark = marks[kanaIndex]!;
      // 答えにある数より多く入れた文字は、薄くても答えに入っている。
      return mark === "absent" && bestMarks.get(kana) !== "absent"
        ? null
        : { mark, kana, place: { rowIndex, kanaIndex } };
    }).filter((clue) => clue !== null),
  );
}

function contradicts(
  { mark, kana, place: { kanaIndex } }: KotobaAteClue,
  slots: KotobaAteSlots,
): boolean {
  const placed = slots[kanaIndex] ?? null;
  switch (mark) {
    case "absent":
      return slots.includes(kana);
    case "elsewhere":
      return placed === kana;
    case "exact":
      return placed !== null && placed !== kana;
  }
}

function findContradictedClue(
  clues: readonly KotobaAteClue[],
  slots: KotobaAteSlots,
): KotobaAteClue | null {
  return clues.find((clue) => contradicts(clue, slots)) ?? null;
}

function findUnusedClue(
  clues: readonly KotobaAteClue[],
  slots: KotobaAteSlots,
): KotobaAteClue | null {
  return (
    clues.find(
      ({ mark, kana }) => mark === "elsewhere" && !slots.includes(kana),
    ) ?? null
  );
}

/** 印から見て、その文字がまだ入りうる場所。 */
function listOpenPositions(
  clues: readonly KotobaAteClue[],
  kana: KotobaAteKana,
  slots: KotobaAteSlots,
): number[] {
  return kotobaAteSlotIndexes.filter(
    (position) =>
      slots[position] === null &&
      !clues.some(
        ({ mark, kana: marked, place }) =>
          place.kanaIndex === position &&
          (mark === "exact" || (mark === "elsewhere" && marked === kana)),
      ),
  );
}

function listSameCluePlaces(
  clues: readonly KotobaAteClue[],
  { mark, kana, place: { kanaIndex } }: KotobaAteClue,
): KotobaAteTutorialPlace[] {
  return clues
    .filter(
      (clue) =>
        clue.mark === mark &&
        clue.kana === kana &&
        (mark === "absent" || clue.place.kanaIndex === kanaIndex),
    )
    .map(({ place }) => place);
}

function describeContradiction({
  mark,
  kana,
  place: { kanaIndex },
}: KotobaAteClue): string {
  const position = `${kanaIndex + 1}文字目`;
  switch (mark) {
    case "absent":
      return `「${kana}」は薄い文字なので\n答えに入っていません`;
    case "elsewhere":
      return `丸で囲まれた「${kana}」は\n${position}ではない場所に入ります`;
    case "exact":
      return `${position}には\n濃い「${kana}」が入ります`;
  }
}

function describeMissing({ kana }: KotobaAteClue): string {
  return `入れた言葉に「${kana}」がありません\n丸で囲まれた文字は答えに入っています`;
}

/** 決定した言葉が、その前までに付いていた印に合わないわけ。 */
function describeSubmittedContradiction(
  state: KotobaAteTutorialBoardState,
): string | null {
  const markedWords = listKotobaAteTutorialMarkedWords(state);
  const submitted = markedWords.at(-1);
  if (submitted === undefined) {
    return null;
  }
  const clues = listClues(markedWords.slice(0, -1));
  const submittedSlots = [...submitted.word];
  const contradicted = findContradictedClue(clues, submittedSlots);
  if (contradicted !== null) {
    return describeContradiction(contradicted);
  }
  const unused = findUnusedClue(clues, submittedSlots);
  return unused === null ? null : describeMissing(unused);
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

/** 使えないと分かった言葉が入ったまま残っているなら、そのわけ。 */
function getKeptWordRejection({
  lastMove,
}: KotobaAteTutorialBoardState): KotobaAteReplaceableDraftRejection | null {
  return lastMove?.type === "rejected" &&
    isReplaceableKotobaAteDraftRejection(lastMove.reason)
    ? lastMove.reason
    : null;
}

export function isKotobaAteTutorialDraftReplaceable(
  state: KotobaAteTutorialBoardState,
): boolean {
  return (
    state.puzzleState.draft.selection === null &&
    getKeptWordRejection(state) !== null
  );
}

function describeTypedMove(
  before: KotobaAteDraft,
  after: KotobaAteDraft,
): KotobaAteTutorialMove {
  const passedIndex = findNewlyPassedKotobaAteIndex(before, after);
  return {
    type: "typed",
    kanaIndex: passedIndex ?? after.placedOrder.at(-1) ?? 0,
    passed: passedIndex !== null,
  };
}

function clearReplaceableDraft(
  state: KotobaAteTutorialBoardState,
): KotobaAteState {
  return isKotobaAteTutorialDraftReplaceable(state)
    ? clearKotobaAteDraft(state.puzzleState)
    : state.puzzleState;
}

function typeKana(
  state: KotobaAteTutorialBoardState,
  kana: KotobaAteKana,
  source: KotobaAteKanaSource,
): MoveResult {
  const before = clearReplaceableDraft(state);
  const after = placeKotobaAteKana(state.problem, before, kana, source);
  return after === before
    ? reject(state, "full")
    : move(
        state,
        after,
        describeTypedMove(before.draft, after.draft),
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
  const puzzleState = submitKotobaAteDraft(state.problem, state.puzzleState);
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
  if (isKotobaAteTutorialDraftReplaceable(state)) {
    return move(
      state,
      clearReplaceableDraft(state),
      { type: "erased" },
      "continued",
    );
  }
  return readInput(state).room > 0
    ? { state, outcome: "ignored" }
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
      return typeKana(state, action.kana, action.source);
    case "submit":
      return submit(state, action.acceptedWords);
    case "submitUnfinished":
      return reject(state, "incomplete");
    case "chooseSlot": {
      const rejected = getKeptWordRejection(state) !== null;
      return {
        state: {
          ...state,
          puzzleState: chooseKotobaAteSlot(puzzleState, action.index),
          lastMove: rejected ? state.lastMove : null,
        },
        outcome: rejected ? "violated" : "continued",
      };
    }
    case "changeForm": {
      const next = changeKotobaAteKanaForm(puzzleState);
      return next === puzzleState
        ? { state, outcome: "ignored" }
        : move(state, next, { type: "changed" }, "continued");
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
  if (
    action.type === "makeRoom" ||
    action.type === "returnToHandOff" ||
    action.type === "chooseSlot"
  ) {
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
  exact: "濃い文字",
  elsewhere: "丸で囲まれた文字",
  absent: "薄い文字",
} as const satisfies Record<KotobaAteMark, string>;

function describeOutsideStep(
  step: KotobaAteTutorialStep,
  earnedRuleIds: readonly KotobaAteTutorialRuleId[],
  state: KotobaAteTutorialBoardState,
  outsideKana: KotobaAteKana | null,
): TutorialMessage {
  const { slots, cursor } = readInput(state);
  const { detail } = step.message;
  // まだ伝えていないルールを、わけに使わない。
  const clues = listClues(listKotobaAteTutorialMarkedWords(state)).filter(
    ({ mark }) => earnedRuleIds.includes(mark),
  );
  if (outsideKana === null) {
    return {
      headline:
        cursor === null
          ? step.message.headline
          : `先に${cursor + 1}文字目を入れます`,
      detail,
    };
  }
  const contradicted = findContradictedClue(
    clues,
    slots.map((kana, index) => (index === cursor ? outsideKana : kana)),
  );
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
    ? listOpenPositions(clues, outsideKana, slots).find(
        (position) => position !== cursor,
      )
    : undefined;
  return {
    headline:
      otherPosition === undefined || cursor === null
        ? `「${outsideKana}」が入るかは\nまだ分かりません`
        : `「${outsideKana}」は${otherPosition + 1}文字目かもしれないので\nまだ${cursor + 1}文字目に決まりません`,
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
    detail: "「消す」を押すと最後に入れた文字が消えて\n入れ直せます",
  },
  repeated: {
    headline: "もう入れた言葉です",
    detail: "次の文字を入れると\n濃い文字を残して入れ直せます",
  },
  unknown: {
    headline: "辞書に無い言葉です",
    detail: "次の文字を入れると\n濃い文字を残して入れ直せます",
  },
} as const satisfies Record<KotobaAteDraftRejection | "full", TutorialMessage>;

/** 断られた後に、次の文字が入る場所に合わせて、入れ直し方を言う。 */
function describeRejection(
  state: KotobaAteTutorialBoardState,
  reason: KotobaAteDraftRejection | "full",
): TutorialMessage {
  const message = rejectionMessages[reason];
  const { selection } = state.puzzleState.draft;
  if (selection === null) {
    return message;
  }
  if (getKeptWordRejection(state) !== null) {
    return {
      ...message,
      detail: `次の文字を入れると\n押した${selection.index + 1}文字目だけが替わります`,
    };
  }
  const { slots } = readInput(state);
  if (!slots.includes(null)) {
    return {
      ...message,
      detail: `${selection.index + 1}文字目のローマ字を最後まで打って\n「決定」を押します`,
    };
  }
  return slots[selection.index] === null
    ? message
    : { ...message, detail: "空いた場所を押してから\n残りの文字を入れます" };
}

function describeKotobaAteTutorialViolation(
  { step, earnedRuleIds }: KotobaAteTutorialSituation,
  state: KotobaAteTutorialBoardState,
): TutorialMessage {
  const { lastMove } = state;
  if (step !== null && lastMove?.type === "outside-step") {
    return describeOutsideStep(step, earnedRuleIds, state, lastMove.kana);
  }
  if (lastMove?.type === "rejected") {
    return describeRejection(state, lastMove.reason);
  }
  if (lastMove?.type === "exhausted" || lastMove?.type === "returned") {
    return {
      headline: `${KOTOBA_ATE_GUESS_LIMIT}回で当てられないと\n「回数切れ」で終わります`,
      detail: "「か」を入れた所からやり直します",
    };
  }
  return {
    headline: describeSubmittedContradiction(state) ?? freePlay.headline,
    detail: "上の言葉を手がかりに\nもう一度考えます",
  };
}

/** 行を選んでから文字を押す画面で、答えの文字がまだ出ていなければ、先に押す行を言う。 */
export function describeKotobaAteTutorialRow(
  { rowDetail }: KotobaAteTutorialStep,
  message: TutorialMessage,
): TutorialMessage {
  return rowDetail === undefined ? message : { ...message, detail: rowDetail };
}

export type KotobaAteTutorialHint = {
  message: TutorialMessage;
  key: KotobaAteTutorialKey | null;
  /** 先に押す、今の言葉の中の場所。 */
  slotIndex: number | null;
  reasonPlaces: readonly KotobaAteTutorialPlace[];
};

const nothingPlaced: KotobaAteSlots = createKotobaAteDraft().placed;

/** 印に合わない文字を置いた場所。 */
function listContradictedIndexes(
  { mark, kana, place: { kanaIndex } }: KotobaAteClue,
  slots: KotobaAteSlots,
): number[] {
  return mark === "absent"
    ? kotobaAteSlotIndexes.filter((index) => slots[index] === kana)
    : [kanaIndex];
}

/** 入れ直すために空ける場所。`missingKana` の入る所を選び、丸で囲まれた文字はできるだけ残す。 */
function listVacatableIndexes(
  clues: readonly KotobaAteClue[],
  { placed }: KotobaAteDraft,
  missingKana: KotobaAteKana | null,
): number[] {
  const openIndexes =
    missingKana === null
      ? kotobaAteSlotIndexes
      : listOpenPositions(clues, missingKana, nothingPlaced);
  const vacatable = openIndexes.filter((index) => placed[index] !== null);
  const unsupported = vacatable.filter(
    (index) =>
      !clues.some(
        ({ mark, kana }) => mark === "elsewhere" && kana === placed[index],
      ),
  );
  return unsupported.length > 0 ? unsupported : vacatable;
}

/** 「消す」が効く文字がその場所に無ければ、先にその場所を押させる。 */
function guideErasing(
  draft: KotobaAteDraft,
  indexes: readonly number[],
): Pick<KotobaAteTutorialHint, "key" | "slotIndex"> & { detail: string } {
  const editableIndex = findKotobaAteEditableIndex(draft);
  const index =
    indexes.find((candidate) => candidate === editableIndex) ?? indexes[0]!;
  const target = `${index + 1}文字目の「${draft.placed[index]}」`;
  return index === editableIndex
    ? {
        detail: `「消す」を押すと\n${target}が消えます`,
        key: { type: "erase" },
        slotIndex: null,
      }
    : {
        detail: `${target}を押してから\n「消す」を押すと消えます`,
        key: null,
        slotIndex: index,
      };
}

/** 次に見る文字を示す。まだ調べていない文字は言わない。 */
export function findKotobaAteTutorialHint(
  state: KotobaAteTutorialBoardState,
): KotobaAteTutorialHint {
  const { slots } = readInput(state);
  const { draft } = state.puzzleState;
  const clues = listClues(listKotobaAteTutorialMarkedWords(state));

  function hintErasing(
    headline: string,
    indexes: readonly number[],
    reasonPlaces: readonly KotobaAteTutorialPlace[],
  ): KotobaAteTutorialHint {
    const { detail, ...target } = guideErasing(draft, indexes);
    return { message: { headline, detail }, ...target, reasonPlaces };
  }

  const contradicted = findContradictedClue(clues, slots);
  if (contradicted !== null) {
    return hintErasing(
      describeContradiction(contradicted),
      listContradictedIndexes(contradicted, slots),
      listSameCluePlaces(clues, contradicted),
    );
  }
  const unused = findUnusedClue(clues, slots);
  if (!slots.includes(null)) {
    if (unused !== null) {
      return hintErasing(
        describeMissing(unused),
        listVacatableIndexes(clues, draft, unused.kana),
        listSameCluePlaces(clues, unused),
      );
    }
    // 断られた言葉をもう一度決定させない。
    const rejection = getKeptWordRejection(state);
    if (rejection !== null) {
      return hintErasing(
        rejectionMessages[rejection].headline,
        listVacatableIndexes(clues, draft, null),
        [],
      );
    }
    return {
      message: {
        headline: `${KOTOBA_ATE_WORD_LENGTH}文字そろいました`,
        detail: "「決定」を押すと\n答えに入っている文字が分かります",
      },
      key: submitKey,
      slotIndex: null,
      reasonPlaces: [],
    };
  }
  if (unused !== null) {
    const markedPlaces = clues
      .filter(({ mark, kana }) => mark === "elsewhere" && kana === unused.kana)
      .map(({ place }) => place);
    const markedPositions = [
      ...new Set(markedPlaces.map(({ kanaIndex }) => kanaIndex)),
    ]
      .sort()
      .map((kanaIndex) => `${kanaIndex + 1}文字目`)
      .join("・");
    return {
      message: {
        headline: `丸で囲まれた「${unused.kana}」は\n答えのどこかに入ります`,
        detail: `丸で囲まれた${markedPositions}とは\n違う場所に入れます`,
      },
      key: null,
      slotIndex: null,
      reasonPlaces: markedPlaces,
    };
  }
  return {
    message: {
      headline: "上の言葉を手がかりに\nまだ出ていない文字を足します",
      detail: "薄い文字は答えに入っていません",
    },
    key: null,
    slotIndex: null,
    reasonPlaces: clues
      .filter(({ mark }) => mark === "absent")
      .map(({ place }) => place),
  };
}

export const KOTOBA_ATE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const freePlay: TutorialMessage = {
  headline: "残りの文字を入れて\n答えを当ててみましょう",
  detail: "上の言葉を手がかりに考えます",
};

/** 手を離した所では、最後の手順の文字が決まったわけを添える。 */
export function describeKotobaAteTutorialFreePlay({
  puzzleState: { guesses, draft },
}: KotobaAteTutorialBoardState): TutorialMessage {
  return guesses.length === handOffState.guesses.length &&
    draft.placed.join() === handOffState.draft.placed.join()
    ? {
        ...freePlay,
        detail:
          "丸で囲まれた「か」は2文字目と4文字目に入らず\n3文字目は濃い「な」なので\n1文字目に入ります",
      }
    : freePlay;
}

// 手順に無い文字の区別は、レベル1でも要るので、終わりに伝える。
const completionDetail =
  "「が」や「っ」は「か」や「つ」と別の文字です\n入れ方や細かいルールは\n上の「遊び方」で見られます";

export const kotobaAteTutorial: Tutorial<
  KotobaAteTutorialRuleId,
  KotobaAteTutorialStep,
  KotobaAteTutorialBoardState,
  KotobaAteTutorialAction
> = {
  intro: {
    purpose: `隠れている${KOTOBA_ATE_WORD_LENGTH}文字の言葉を\n${KOTOBA_ATE_GUESS_LIMIT}回以内に当てるパズルです`,
    goalCaption: "全ての文字が濃くなると当たりです",
  },
  rules: [
    { id: "exact", label: "濃い文字は場所も合っています" },
    {
      id: "elsewhere",
      label: "丸で囲まれた文字は入っていますが場所が違います",
    },
    { id: "absent", label: "薄い文字は答えに入っていません" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "当たりです\n本番でも同じように当てます",
      detail: completionDetail,
    },
    play: {
      headline: "当たりです\nプレイ中の問題も同じように当てます",
      detail: completionDetail,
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
    puzzleState: { guesses: goalGuesses, draft: createKotobaAteDraft() },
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
