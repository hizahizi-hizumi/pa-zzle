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
  listKotobaAteSlotIndexes,
  readKotobaAteDraftSlots,
} from "@/games/kotoba-ate/puzzle/draft";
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
  listKotobaAteCarriedKana,
  listKotobaAteMarkedWords,
  listKotobaAteOpenedKana,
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
import { ERASE_BUTTON_NAME } from "@/games/play-vocabulary";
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
  | { type: "submit" }
  /** 文字にならないローマ字が残ったまま決定した。 */
  | { type: "submitUnfinished" }
  /** 空いた場所の無い所へ次の文字を打ち始めた。 */
  | { type: "makeRoom" }
  /** 使い切った盤面を見せ終えた。 */
  | { type: "returnToHandOff" };

export type KotobaAteTutorialPlace = { rowIndex: number; kanaIndex: number };

export type KotobaAteTutorialKey =
  | { type: "kana"; kana: KotobaAteKana }
  | { type: "erase" | "submit" };

/** 手順の中で、キーを1つ押す所。 */
export type KotobaAteTutorialPress = {
  /** 印を付けるキー。押すキーを自分で探させる所では空。 */
  cuedKeys: readonly KotobaAteTutorialKey[];
  answer: KotobaAteTutorialKey;
  detail: string;
  /** 答えの文字のキーが、まだ選んでいない行にある間の補足。 */
  rowDetail?: string;
  /** その手を決める、印の付いた文字。 */
  reasonPlaces: readonly KotobaAteTutorialPlace[];
};

export type KotobaAteTutorialStep = TutorialStep<KotobaAteTutorialRuleId> & {
  presses: readonly KotobaAteTutorialPress[];
};

/** 手を離した後に、言葉を受け付けないわけ。 */
type KotobaAteTutorialRejection = KotobaAteDraftRejection | "full";

export type KotobaAteTutorialMove =
  | { type: "typed" | "changed"; kanaIndex: number; passed: boolean }
  | { type: "erased" }
  | { type: "submitted" }
  /** 手順の手ではないので、盤面へ入れなかった。 */
  | { type: "outside-step"; kana: KotobaAteKana | null }
  | { type: "rejected"; reason: KotobaAteTutorialRejection }
  | { type: "exhausted" }
  | { type: "returned" };

/** `moveCount` は、同じ所への合図をやり直す目印に使う。 */
export type KotobaAteTutorialBoardState = {
  problem: KotobaAteProblem;
  puzzleState: KotobaAteState;
  /** 今の手順の中で、次に押す所。 */
  pressIndex: number;
  moveCount: number;
  lastMove: KotobaAteTutorialMove | null;
};

export type KotobaAteTutorialSituation = TutorialSituation<
  KotobaAteTutorialRuleId,
  KotobaAteTutorialStep
>;

const { problem, guesses: guidedGuesses } = kotobaAteTutorialExamples.lesson;
const goalExample = kotobaAteTutorialExamples.goal;

export const KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING = "雷";

const wordLength = problem.answer.length;
const slotIndexes = listKotobaAteSlotIndexes(wordLength);

function kanaKey(kana: KotobaAteKana): KotobaAteTutorialKey {
  return { type: "kana", kana };
}

const submitKey = { type: "submit" } as const satisfies KotobaAteTutorialKey;

function describeRowPress(rowKana: KotobaAteKana): string {
  return `上の段の「${rowKana}」を押すと\n下の段に${rowKana}行の文字が並びます`;
}

const submitPress: KotobaAteTutorialPress = {
  cuedKeys: [submitKey],
  answer: submitKey,
  detail: "「決定」を押すと\n答えに入っている文字が分かります",
  reasonPlaces: [],
};

function createStep(
  headline: string,
  introducedRuleId: KotobaAteTutorialRuleId | null,
  presses: readonly [KotobaAteTutorialPress, ...KotobaAteTutorialPress[]],
): KotobaAteTutorialStep {
  return {
    message: { headline, detail: presses[0].detail },
    introducedRuleId,
    presses,
  };
}

const steps: readonly KotobaAteTutorialStep[] = [
  createStep("1文字だけ開いている濃い文字は\n場所も合っています", "exact", [
    {
      cuedKeys: [kanaKey("く")],
      answer: kanaKey("く"),
      detail: "印の「く」を押すと1文字目に入ります",
      rowDetail: describeRowPress("か"),
      reasonPlaces: [],
    },
  ]),
  createStep("意味の無い並びでも決定できます", null, [
    {
      cuedKeys: [kanaKey("き")],
      answer: kanaKey("き"),
      detail: "印の「き」を押すと2文字目に入ります",
      rowDetail: describeRowPress("か"),
      reasonPlaces: [],
    },
    {
      cuedKeys: [kanaKey("か")],
      answer: kanaKey("か"),
      detail: "印の「か」を押すと\n濃い「な」を残して4文字目に入ります",
      rowDetail: describeRowPress("か"),
      reasonPlaces: [],
    },
    submitPress,
  ]),
  createStep("薄い文字は答えに入っていません", "absent", [
    {
      cuedKeys: [kanaKey("く"), kanaKey("き"), kanaKey("け")],
      answer: kanaKey("け"),
      detail:
        "印の付いた文字のうち\nまだ出ていない文字を押して1文字目に入れます",
      rowDetail: describeRowPress("か"),
      reasonPlaces: [
        { rowIndex: 0, kanaIndex: 0 },
        { rowIndex: 0, kanaIndex: 1 },
      ],
    },
  ]),
  createStep(
    "丸で囲まれた文字は\n答えに入っていますが場所が違います",
    "elsewhere",
    [
      {
        cuedKeys: [kanaKey("く"), kanaKey("き"), kanaKey("か")],
        answer: kanaKey("か"),
        detail: "丸で囲まれた文字を押して\n2文字目に入れます",
        rowDetail: "丸で囲まれた文字を見て\n上の段でその文字の行を押します",
        reasonPlaces: [{ rowIndex: 0, kanaIndex: 3 }],
      },
      {
        cuedKeys: [kanaKey("み")],
        answer: kanaKey("み"),
        detail: "印の「み」を押すと4文字目に入ります",
        rowDetail: describeRowPress("ま"),
        reasonPlaces: [],
      },
      submitPress,
    ],
  ),
  createStep("上の2つの結果を見比べて\n1文字目に入る文字を探します", null, [
    {
      cuedKeys: [],
      answer: kanaKey("か"),
      detail: "丸で囲まれた文字のうち\n1文字目にしか入らない文字を押します",
      reasonPlaces: [
        { rowIndex: 0, kanaIndex: 3 },
        { rowIndex: 1, kanaIndex: 1 },
        { rowIndex: 1, kanaIndex: 2 },
        { rowIndex: 1, kanaIndex: 3 },
      ],
    },
  ]),
];

export function findKotobaAteTutorialPress(
  { step }: Pick<KotobaAteTutorialSituation, "step">,
  { pressIndex }: Pick<KotobaAteTutorialBoardState, "pressIndex">,
): KotobaAteTutorialPress | null {
  return step?.presses[pressIndex] ?? null;
}

const handOffState: KotobaAteState = placeKotobaAteKana(
  problem,
  { guesses: guidedGuesses, draft: createKotobaAteDraft(wordLength) },
  "か",
  "key",
);

export function listKotobaAteTutorialMarkedWords({
  problem: words,
  puzzleState,
}: KotobaAteTutorialBoardState): KotobaAteMarkedWord[] {
  return listKotobaAteMarkedWords(words, puzzleState);
}

type DraftReading = {
  /** 場所まで分かった文字を補った、今の言葉。 */
  slots: KotobaAteSlots;
  cursor: number | null;
  room: number;
};

function readDraft({
  problem: openedAnswer,
  puzzleState,
}: KotobaAteTutorialBoardState): DraftReading {
  const { draft } = puzzleState;
  const knownKana = listKotobaAteCarriedKana(openedAnswer, puzzleState);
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
  const bestMarks = collectKotobaAteKanaMarks(
    markedWords,
    listKotobaAteOpenedKana(problem),
  );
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
  return slotIndexes.filter(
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
  return `入れた文字に「${kana}」がありません\n丸で囲まれた文字は答えに入っています`;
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
  reason: KotobaAteTutorialRejection,
): MoveResult {
  return move(
    state,
    state.puzzleState,
    { type: "rejected", reason },
    "violated",
  );
}

/** もう入れたと断られた並びが、入ったまま残っているか。 */
function keepsRepeatedWord({ lastMove }: KotobaAteTutorialBoardState): boolean {
  return lastMove?.type === "rejected" && lastMove.reason === "repeated";
}

export function isKotobaAteTutorialDraftReplaceable(
  state: KotobaAteTutorialBoardState,
): boolean {
  return state.puzzleState.draft.selection === null && keepsRepeatedWord(state);
}

function describeKanaMove(
  type: "typed" | "changed",
  before: KotobaAteDraft,
  after: KotobaAteDraft,
): KotobaAteTutorialMove {
  const passedIndex = findNewlyPassedKotobaAteIndex(before, after);
  return {
    type,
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
        describeKanaMove("typed", before.draft, after.draft),
        "continued",
      );
}

function submit(state: KotobaAteTutorialBoardState): MoveResult {
  const rejection = findKotobaAteDraftRejection(
    state.problem,
    state.puzzleState,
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
  return readDraft(state).room > 0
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
      return submit(state);
    case "submitUnfinished":
      return reject(state, "incomplete");
    case "chooseSlot": {
      const rejected = keepsRepeatedWord(state);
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
      const next = changeKotobaAteKanaForm(state.problem, puzzleState);
      return next === puzzleState
        ? { state, outcome: "ignored" }
        : move(
            state,
            next,
            describeKanaMove("changed", puzzleState.draft, next.draft),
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
  const press = findKotobaAteTutorialPress({ step }, state);
  if (step === null || press === null) {
    return performFreely(state, action);
  }
  if (isSameKey(press.answer, action)) {
    const performed = performFreely(state, action);
    const pressIndex = state.pressIndex + 1;
    return pressIndex < step.presses.length
      ? { state: { ...performed.state, pressIndex }, outcome: "continued" }
      : { state: { ...performed.state, pressIndex: 0 }, outcome: "stepped" };
  }
  if (
    action.type === "makeRoom" ||
    action.type === "returnToHandOff" ||
    action.type === "chooseSlot"
  ) {
    return { state, outcome: "ignored" };
  }
  const isCued = press.cuedKeys.some((key) => isSameKey(key, action));
  return press.cuedKeys.length > 0 && !isCued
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
  { detail }: KotobaAteTutorialPress,
  earnedRuleIds: readonly KotobaAteTutorialRuleId[],
  state: KotobaAteTutorialBoardState,
  outsideKana: KotobaAteKana | null,
): TutorialMessage {
  const { slots, cursor } = readDraft(state);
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
    headline: `まだ${wordLength}文字に足りません`,
    detail: "残りの文字を入れて「決定」を押します",
  },
  full: {
    headline: `もう${wordLength}文字入っています`,
    detail: `${ERASE_BUTTON_NAME}を押すと\n最後に入れた文字が消えて入れ直せます`,
  },
  repeated: {
    headline: "前に決定した並びと同じです",
    detail: "次の文字を入れると\n濃い文字を残して入れ直せます",
  },
} as const satisfies Record<KotobaAteTutorialRejection, TutorialMessage>;

/** 断られた後に、次の文字が入る場所に合わせて、入れ直し方を言う。 */
function describeRejection(
  state: KotobaAteTutorialBoardState,
  reason: KotobaAteTutorialRejection,
): TutorialMessage {
  const message = rejectionMessages[reason];
  const { selection } = state.puzzleState.draft;
  if (selection === null) {
    return message;
  }
  if (keepsRepeatedWord(state)) {
    return {
      ...message,
      detail: `次の文字を入れると\n押した${selection.index + 1}文字目だけが替わります`,
    };
  }
  const { slots } = readDraft(state);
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
  const press = findKotobaAteTutorialPress({ step }, state);
  if (step !== null && press !== null && lastMove?.type === "outside-step") {
    return describeOutsideStep(
      step,
      press,
      earnedRuleIds,
      state,
      lastMove.kana,
    );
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
    detail: "上の結果を手がかりに\nもう一度考えます",
  };
}

/** 行を選んでから文字を押す画面で、答えの文字がまだ出ていなければ、先に押す行を言う。 */
export function describeKotobaAteTutorialPress(
  { detail, rowDetail }: KotobaAteTutorialPress,
  { headline }: TutorialMessage,
  answerRowSelected: boolean,
): TutorialMessage {
  return {
    headline,
    detail: answerRowSelected ? detail : (rowDetail ?? detail),
  };
}

export type KotobaAteTutorialHint = {
  message: TutorialMessage;
  key: KotobaAteTutorialKey | null;
  /** 先に押す、今の言葉の中の場所。 */
  slotIndex: number | null;
  reasonPlaces: readonly KotobaAteTutorialPlace[];
};

const nothingPlaced: KotobaAteSlots = createKotobaAteDraft(wordLength).placed;

/** 印に合わない文字を置いた場所。 */
function listContradictedIndexes(
  { mark, kana, place: { kanaIndex } }: KotobaAteClue,
  slots: KotobaAteSlots,
): number[] {
  return mark === "absent"
    ? slotIndexes.filter((index) => slots[index] === kana)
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
      ? slotIndexes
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
        detail: `${ERASE_BUTTON_NAME}を押すと\n${target}が消えます`,
        key: { type: "erase" },
        slotIndex: null,
      }
    : {
        detail: `${target}を押してから\n${ERASE_BUTTON_NAME}を押すと消えます`,
        key: null,
        slotIndex: index,
      };
}

/** 次に見る文字を示す。まだ調べていない文字は言わない。 */
export function findKotobaAteTutorialHint(
  state: KotobaAteTutorialBoardState,
): KotobaAteTutorialHint {
  const { slots } = readDraft(state);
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
    // 断られた並びをもう一度決定させない。
    if (keepsRepeatedWord(state)) {
      return hintErasing(
        rejectionMessages.repeated.headline,
        listVacatableIndexes(clues, draft, null),
        [],
      );
    }
    return {
      message: {
        headline: `${wordLength}文字そろいました`,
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
      headline: "上の結果を手がかりに\nまだ出ていない文字を足します",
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
  detail: "上の結果を手がかりに考えます",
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

function createBoardState(
  shownProblem: KotobaAteProblem,
  puzzleState: KotobaAteState,
): KotobaAteTutorialBoardState {
  return {
    problem: shownProblem,
    puzzleState,
    pressIndex: 0,
    moveCount: 0,
    lastMove: null,
  };
}

export const kotobaAteTutorial: Tutorial<
  KotobaAteTutorialRuleId,
  KotobaAteTutorialStep,
  KotobaAteTutorialBoardState,
  KotobaAteTutorialAction
> = {
  intro: {
    purpose: `隠れている言葉を\n${KOTOBA_ATE_GUESS_LIMIT}回以内に当てるパズルです`,
    goalCaption: "全ての文字が濃くなると当たりです",
  },
  rules: [
    { id: "exact", label: "濃い文字は場所も合っています" },
    { id: "absent", label: "薄い文字は答えに入っていません" },
    {
      id: "elsewhere",
      label: "丸で囲まれた文字は入っていますが場所が違います",
    },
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
  start: () =>
    createBoardState(problem, createInitialKotobaAteState(wordLength)),
  goal: () =>
    createBoardState(goalExample.problem, {
      guesses: goalExample.guesses,
      draft: createKotobaAteDraft(goalExample.problem.answer.length),
    }),
  perform: performKotobaAteTutorialAction,
  describeViolation: describeKotobaAteTutorialViolation,
};

export const _private = {
  problem,
  guidedGuesses,
  handOffState,
  listClues,
  listOpenPositions,
  contradicts,
};
