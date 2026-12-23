import {
  appendKotobaAteDraftInputKana,
  changeLastKotobaAteDraftInputKanaForm,
  eraseKotobaAteDraftInputKana,
  type KotobaAteDraftInputState,
  submitKotobaAteDraftInput,
} from "@/games/kotoba-ate/play/draft-input";
import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteState } from "@/games/kotoba-ate/puzzle/state";
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";
import {
  canInputKotobaAteSession,
  createKotobaAteSession,
} from "@/games/kotoba-ate/session/session";
import type { KotobaAteHowToPlayExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import type { KotobaAteKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";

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
  };
}

export function createTouchableExampleState({
  problem,
  draft,
}: KotobaAteHowToPlayExample): KotobaAteDraftInputState {
  return createExampleState(problem, { guesses: [], draft });
}

export function pressExampleKey(
  state: KotobaAteDraftInputState,
  key: KotobaAteKey,
  acceptedWords: KotobaAteAcceptedWords,
  operationId: number,
): KotobaAteDraftInputState {
  switch (key.type) {
    case "kana":
      return appendKotobaAteDraftInputKana(state, key.kana, operationId);
    case "changeForm":
      return changeLastKotobaAteDraftInputKanaForm(state, operationId);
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
  draftAccepted,
}: KotobaAteHowToPlayExample): KotobaAteAcceptedWords {
  return { has: () => draftAccepted };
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

function isSameSituation(
  left: KotobaAteDraftInputState,
  right: KotobaAteDraftInputState,
): boolean {
  const [leftWords, rightWords] = [left, right].map(
    ({ session: { puzzleState } }) =>
      [...puzzleState.guesses, puzzleState.draft].join("/"),
  );
  return (
    leftWords === rightWords &&
    (left.operation?.type === "rejected") ===
      (right.operation?.type === "rejected")
  );
}

export function findExampleHint(
  example: KotobaAteHowToPlayExample,
  state: KotobaAteDraftInputState,
): KotobaAteKey | null {
  const { steps } = example;
  const acceptedWords = listAcceptedWords(example);
  let before = createTouchableExampleState(example);
  for (const [index, step] of steps.entries()) {
    if (isSameSituation(before, state)) {
      return step;
    }
    before = pressExampleKey(before, step, acceptedWords, index);
  }
  return null;
}

export function isExampleChanged(
  example: KotobaAteHowToPlayExample,
  state: KotobaAteDraftInputState,
): boolean {
  return !isSameSituation(createTouchableExampleState(example), state);
}

export function canInputExample(
  { rows: { firstRowIndex, rowCount } }: KotobaAteHowToPlayExample,
  { session }: KotobaAteDraftInputState,
): boolean {
  return (
    canInputKotobaAteSession(session) &&
    session.puzzleState.guesses.length + 1 < firstRowIndex + rowCount
  );
}
