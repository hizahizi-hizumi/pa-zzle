import {
  getReplaceableRejectionReason,
  type KotobaAteOperation,
  type KotobaAtePlayState,
  type KotobaAteRejectionReason,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import {
  countKotobaAteDraftRoom,
  findNewlyPassedKotobaAteIndex,
  type KotobaAteKanaSource,
} from "@/games/kotoba-ate/puzzle/draft";
import {
  listKotobaAteKnownKana,
  listKotobaAteMarkedWords,
} from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";
import {
  canInputKotobaAteSession,
  changeKotobaAteSessionKanaForm,
  chooseKotobaAteSessionSlot,
  clearKotobaAteSessionDraft,
  eraseKotobaAteSessionKana,
  isKotobaAteSessionExhausted,
  type KotobaAteSession,
  placeKotobaAteSessionKana,
  submitKotobaAteSessionDraft,
} from "@/games/kotoba-ate/session/session";
import { getProgressAfterSessionChange } from "@/games/play";

export type KotobaAteDraftInputState = Pick<
  KotobaAtePlayState,
  | "session"
  | "progress"
  | "operation"
  | "latestSubmissionId"
  | "waitingSubmittedAt"
  | "repliedSubmittedAt"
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

// 使えないと分かった言葉は、消さなくても次の言葉を打ち始められるようにする。直す場所を選んだ後は、その場所だけを直せるようにする。
export function canReplaceKotobaAteDraft(
  state: Pick<KotobaAteDraftInputState, "operation" | "session">,
): boolean {
  return (
    getReplaceableRejectionReason(state) !== null &&
    state.session.puzzleState.draft.selection === null
  );
}

function clearReplaceableDraft<State extends KotobaAteDraftInputState>(
  current: State,
): State {
  return canReplaceKotobaAteDraft(current)
    ? editDraft(current, clearKotobaAteSessionDraft(current.session), null)
    : current;
}

function hasRoom({ problem, puzzleState }: KotobaAteSession): boolean {
  const knownKana = listKotobaAteKnownKana(
    listKotobaAteMarkedWords(problem, puzzleState),
  );
  return countKotobaAteDraftRoom(puzzleState.draft, knownKana) > 0;
}

export function makeRoomForKotobaAteKana<
  State extends KotobaAteDraftInputState,
>(current: State, operationId: number): State {
  if (
    current.waitingSubmittedAt !== null ||
    !canInputKotobaAteSession(current.session)
  ) {
    return current;
  }
  const prepared = clearReplaceableDraft(current);
  return hasRoom(prepared.session)
    ? prepared
    : rejectKotobaAteDraftInput(prepared, "full", operationId);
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
    ...current,
    session,
    waitingSubmittedAt: null,
    repliedSubmittedAt: submittedAt,
    latestSubmissionId: operationId,
    operation: {
      id: operationId,
      type: "submitted",
      marks: listKotobaAteMarkedWords(problem, puzzleState).at(-1)!.marks,
      exhausts: isKotobaAteSessionExhausted(session),
    },
  };
}

/** 決定した言葉への返事を見せ終えてから、当たりへ進める。 */
export function completeKotobaAteReply<State extends KotobaAteDraftInputState>(
  current: State,
): State {
  return current.repliedSubmittedAt === null
    ? current
    : {
        ...current,
        repliedSubmittedAt: null,
        progress: getProgressAfterSessionChange(
          current.progress,
          current.session.status,
        ),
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

export function placeKotobaAteDraftInputKana<
  State extends KotobaAteDraftInputState,
>(
  current: State,
  kana: string,
  source: KotobaAteKanaSource,
  operationId: number,
): State {
  if (!canInputKotobaAteSession(current.session)) {
    return current;
  }
  const prepared = clearReplaceableDraft(current);
  let { session } = prepared;
  let overflows = false;
  const passedIndexes: number[] = [];
  for (const character of kana) {
    const next = placeKotobaAteSessionKana(session, character, source);
    overflows ||= next === session;
    const passedIndex = findNewlyPassedKotobaAteIndex(
      session.puzzleState.draft,
      next.puzzleState.draft,
    );
    if (passedIndex !== null) {
      passedIndexes.push(passedIndex);
    }
    session = next;
  }
  const placed = editDraft(prepared, session, {
    id: operationId,
    type: "typed",
    passedIndexes,
  });
  return overflows && placed.waitingSubmittedAt === null
    ? rejectKotobaAteDraftInput(placed, "full", operationId)
    : placed;
}

export function eraseKotobaAteDraftInputKana<
  State extends KotobaAteDraftInputState,
>(current: State): State {
  return editDraft(current, eraseKotobaAteSessionKana(current.session), null);
}

export function changeKotobaAteDraftInputKanaForm<
  State extends KotobaAteDraftInputState,
>(current: State, operationId: number): State {
  return editDraft(current, changeKotobaAteSessionKanaForm(current.session), {
    id: operationId,
    type: "changed",
  });
}

export function chooseKotobaAteDraftInputSlot<
  State extends KotobaAteDraftInputState,
>(current: State, index: number): State {
  return {
    ...current,
    session: chooseKotobaAteSessionSlot(current.session, index),
  };
}

/** 打ちかけのローマ字が残ったままの決定を断る。 */
export function rejectUnfinishedKotobaAteDraftInput<
  State extends KotobaAteDraftInputState,
>(current: State, operationId: number): State {
  return canInputKotobaAteSession(current.session)
    ? rejectKotobaAteDraftInput(current, "incomplete", operationId)
    : current;
}
