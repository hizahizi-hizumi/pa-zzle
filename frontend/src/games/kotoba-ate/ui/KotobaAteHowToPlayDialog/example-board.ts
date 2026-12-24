import {
  changeKotobaAteDraftInputKanaForm,
  chooseKotobaAteDraftInputSlot,
  eraseKotobaAteDraftInputKana,
  type KotobaAteDraftInputState,
  placeKotobaAteDraftInputKana,
  submitKotobaAteDraftInput,
} from "@/games/kotoba-ate/play/draft-input";
import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import {
  createKotobaAteDraft,
  type KotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteState } from "@/games/kotoba-ate/puzzle/state";
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";
import {
  canInputKotobaAteSession,
  createKotobaAteSession,
} from "@/games/kotoba-ate/session/session";
import type {
  KotobaAteExampleStep,
  KotobaAteHowToPlayExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";

// 例は時間を使わないので、どの操作も同じ時刻に行ったことにする。
const EXAMPLE_TIME = 0;

export function createExampleState(
  problem: KotobaAteProblem,
  puzzleState: KotobaAteState,
): KotobaAteDraftInputState {
  return {
    session: { ...createKotobaAteSession(problem, EXAMPLE_TIME), puzzleState },
    progress: "playing",
    operation: null,
    latestSubmissionId: null,
    waitingSubmittedAt: null,
    repliedSubmittedAt: null,
  };
}

export function createTouchableExampleState({
  problem,
  draft,
}: KotobaAteHowToPlayExample): KotobaAteDraftInputState {
  return createExampleState(problem, {
    guesses: [],
    draft: createKotobaAteDraft(draft),
  });
}

export function performExampleStep(
  state: KotobaAteDraftInputState,
  step: KotobaAteExampleStep,
  acceptedWords: KotobaAteAcceptedWords,
  operationId: number,
): KotobaAteDraftInputState {
  switch (step.type) {
    case "kana":
      return placeKotobaAteDraftInputKana(state, step.kana, "key", operationId);
    case "unlocatedKana":
      return placeKotobaAteDraftInputKana(
        state,
        step.kana,
        step.type,
        operationId,
      );
    case "slot":
      return chooseKotobaAteDraftInputSlot(state, step.index);
    case "changeForm":
      return changeKotobaAteDraftInputKanaForm(state, operationId);
    case "erase":
      return eraseKotobaAteDraftInputKana(state);
    case "submit":
      return submitKotobaAteDraftInput(
        state,
        acceptedWords,
        EXAMPLE_TIME,
        operationId,
      );
  }
}

function listAcceptedWords({
  acceptedWords,
}: KotobaAteHowToPlayExample): KotobaAteAcceptedWords {
  return { has: (word) => acceptedWords.includes(word) };
}

/** 決まった言葉を決定するだけの例なら、本番の辞書が受け付けるか。言葉を変えられる例では `null`。 */
export function listFixedAcceptedWords(
  example: KotobaAteHowToPlayExample,
): KotobaAteAcceptedWords | null {
  return example.columns.length === 0 &&
    example.actions.every((action) => action === "submit")
    ? listAcceptedWords(example)
    : null;
}

// 辞書を読めなかった決定は、言葉が断られたわけではないので、もう一度同じ手を示す。
function getWordRejection({
  operation,
}: KotobaAteDraftInputState): KotobaAteRejectionReason | null {
  return operation?.type === "rejected" &&
    operation.reason !== "dictionary-unavailable"
    ? operation.reason
    : null;
}

function getChosenIndex({ selection }: KotobaAteDraft): number | null {
  return selection?.origin === "chosen" ? selection.index : null;
}

function isSameSituation(
  left: KotobaAteDraftInputState,
  right: KotobaAteDraftInputState,
): boolean {
  const [leftWords, rightWords] = [left, right].map(
    ({ session: { puzzleState } }) =>
      [...puzzleState.guesses, puzzleState.draft.placed.join()].join("/"),
  );
  return (
    leftWords === rightWords &&
    getChosenIndex(left.session.puzzleState.draft) ===
      getChosenIndex(right.session.puzzleState.draft) &&
    getWordRejection(left) === getWordRejection(right)
  );
}

export function findExampleHint(
  example: KotobaAteHowToPlayExample,
  state: KotobaAteDraftInputState,
): KotobaAteExampleStep | null {
  const { steps } = example;
  const acceptedWords = listAcceptedWords(example);
  let before = createTouchableExampleState(example);
  for (const [index, step] of steps.entries()) {
    if (isSameSituation(before, state)) {
      return step;
    }
    before = performExampleStep(before, step, acceptedWords, index);
  }
  return null;
}

export function isExampleChanged(
  example: KotobaAteHowToPlayExample,
  state: KotobaAteDraftInputState,
): boolean {
  return (
    state.operation?.type === "rejected" ||
    !isSameSituation(createTouchableExampleState(example), state)
  );
}

export function canInputExample(
  { guessLimit }: KotobaAteHowToPlayExample,
  { session }: KotobaAteDraftInputState,
): boolean {
  return (
    canInputKotobaAteSession(session) &&
    session.puzzleState.guesses.length < guessLimit
  );
}
