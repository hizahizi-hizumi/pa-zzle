import {
  getReplaceableRejectionReason,
  type KotobaAteOperation,
  type KotobaAtePlayState,
  type KotobaAteRejectionReason,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { listKotobaAteMarkedWords } from "@/games/kotoba-ate/puzzle/rules";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteAcceptedWords,
} from "@/games/kotoba-ate/puzzle/word";
import {
  appendKotobaAteSessionKana,
  canInputKotobaAteSession,
  changeLastKotobaAteSessionKanaForm,
  clearKotobaAteSessionDraft,
  eraseKotobaAteSessionKana,
  isKotobaAteSessionExhausted,
  type KotobaAteSession,
  submitKotobaAteSessionDraft,
} from "@/games/kotoba-ate/session/session";
import { applyPlaySession } from "@/games/play";

export type KotobaAteDraftInputState = Pick<
  KotobaAtePlayState,
  | "session"
  | "progress"
  | "operation"
  | "latestSubmissionId"
  | "waitingSubmittedAt"
>;

/** 辞書が無くても分かる断りだけを確かめるときの、どの言葉も受け付ける辞書。 */
export const everyWord: KotobaAteAcceptedWords = { has: () => true };

function editDraft<State extends KotobaAteDraftInputState>(
  current: State,
  session: KotobaAteSession,
  operation: KotobaAteOperation | null,
): State {
  return session === current.session
    ? current
    : { ...current, session, operation, waitingSubmittedAt: null };
}

export function rejectKotobaAteDraftInput<
  State extends KotobaAteDraftInputState,
>(current: State, reason: KotobaAteRejectionReason, id: number): State {
  const { operation } = current;
  return {
    ...current,
    waitingSubmittedAt: null,
    operation: {
      id,
      type: "rejected",
      reason,
      changesNotice:
        current.waitingSubmittedAt !== null ||
        operation?.type !== "rejected" ||
        operation.reason !== reason,
    },
  };
}

// 使えないと分かった言葉は、消さなくても次の言葉を打ち始められるようにする。
export function canReplaceKotobaAteDraft(
  state: Pick<KotobaAteDraftInputState, "operation">,
): boolean {
  return getReplaceableRejectionReason(state) !== null;
}

export function makeRoomForKotobaAteKana<
  State extends KotobaAteDraftInputState,
>(current: State, operationId: number): State {
  const { session, waitingSubmittedAt } = current;
  if (
    session.puzzleState.draft.length < KOTOBA_ATE_WORD_LENGTH ||
    waitingSubmittedAt !== null ||
    !canInputKotobaAteSession(session)
  ) {
    return current;
  }
  return canReplaceKotobaAteDraft(current)
    ? editDraft(current, clearKotobaAteSessionDraft(session), null)
    : rejectKotobaAteDraftInput(current, "full", operationId);
}

export function submitKotobaAteDraftInput<
  State extends KotobaAteDraftInputState,
>(
  current: State,
  acceptedWords: KotobaAteAcceptedWords,
  submittedAt: number,
  operationId: number,
): State {
  const { session, rejection } = submitKotobaAteSessionDraft(
    current.session,
    acceptedWords,
    submittedAt,
  );
  if (rejection !== null) {
    return rejectKotobaAteDraftInput(current, rejection, operationId);
  }
  if (session === current.session) {
    return current;
  }
  const { problem, puzzleState } = session;
  return {
    ...applyPlaySession(current, session),
    waitingSubmittedAt: null,
    latestSubmissionId: operationId,
    operation: {
      id: operationId,
      type: "submitted",
      marks: listKotobaAteMarkedWords(problem, puzzleState).at(-1)!.marks,
      exhausts: isKotobaAteSessionExhausted(session),
    },
  };
}

// 文字が足りない言葉や入れ直しは辞書が無くても分かるので、辞書を待たずに返す。
export function waitForKotobaAteDictionary<
  State extends KotobaAteDraftInputState,
>(current: State, submittedAt: number, operationId: number): State {
  if (!canInputKotobaAteSession(current.session)) {
    return current;
  }
  const { rejection } = submitKotobaAteSessionDraft(
    current.session,
    everyWord,
    submittedAt,
  );
  return rejection === null
    ? { ...current, operation: null, waitingSubmittedAt: submittedAt }
    : submitKotobaAteDraftInput(current, everyWord, submittedAt, operationId);
}

export function appendKotobaAteDraftInputKana<
  State extends KotobaAteDraftInputState,
>(current: State, kana: string, operationId: number): State {
  const prepared = makeRoomForKotobaAteKana(current, operationId);
  return editDraft(
    prepared,
    appendKotobaAteSessionKana(prepared.session, kana),
    { id: operationId, type: "typed" },
  );
}

export function eraseKotobaAteDraftInputKana<
  State extends KotobaAteDraftInputState,
>(current: State): State {
  return editDraft(current, eraseKotobaAteSessionKana(current.session), null);
}

export function changeLastKotobaAteDraftInputKanaForm<
  State extends KotobaAteDraftInputState,
>(current: State, operationId: number): State {
  return editDraft(
    current,
    changeLastKotobaAteSessionKanaForm(current.session),
    { id: operationId, type: "changed" },
  );
}
