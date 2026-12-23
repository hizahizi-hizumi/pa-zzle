import {
  assertKotobaAteProblem,
  type KotobaAteProblem,
} from "@/games/kotoba-ate/problem/problem";
import {
  findKotobaAteDraftRejection,
  isKotobaAteExhausted,
  isKotobaAteSolved,
  type KotobaAteDraftRejection,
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
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";
import {
  type GameSession,
  getClearedSessionElapsedMs,
  getSessionElapsedMs,
} from "@/games/session";

export type KotobaAteSession = GameSession<KotobaAteProblem, KotobaAteState> & {
  exhaustedAt: number | null;
};

export type KotobaAteSessionResult = {
  elapsedMs: number;
  guessCount: number;
};

export type KotobaAteSubmission = {
  session: KotobaAteSession;
  rejection: KotobaAteDraftRejection | null;
};

export function createKotobaAteSession(
  problem: KotobaAteProblem,
  startedAt: number,
): KotobaAteSession {
  assertKotobaAteProblem(problem);
  return {
    status: "playing",
    problem,
    puzzleState: createInitialKotobaAteState(),
    startedAt,
    clearedAt: null,
    exhaustedAt: null,
  };
}

export function isKotobaAteSessionExhausted({
  problem,
  puzzleState,
}: Pick<KotobaAteSession, "problem" | "puzzleState">): boolean {
  return isKotobaAteExhausted(problem, puzzleState);
}

export function canInputKotobaAteSession(session: KotobaAteSession): boolean {
  return session.status === "playing" && !isKotobaAteSessionExhausted(session);
}

function editDraft(
  session: KotobaAteSession,
  edit: (state: KotobaAteState) => KotobaAteState,
): KotobaAteSession {
  if (!canInputKotobaAteSession(session)) {
    return session;
  }
  const puzzleState = edit(session.puzzleState);
  return puzzleState === session.puzzleState
    ? session
    : { ...session, puzzleState };
}

export function appendKotobaAteSessionKana(
  session: KotobaAteSession,
  kana: string,
): KotobaAteSession {
  return editDraft(session, (state) => appendKotobaAteKana(state, kana));
}

export function eraseKotobaAteSessionKana(
  session: KotobaAteSession,
): KotobaAteSession {
  return editDraft(session, eraseKotobaAteKana);
}

export function clearKotobaAteSessionDraft(
  session: KotobaAteSession,
): KotobaAteSession {
  return editDraft(session, clearKotobaAteDraft);
}

export function changeLastKotobaAteSessionKanaForm(
  session: KotobaAteSession,
): KotobaAteSession {
  return editDraft(session, changeLastKotobaAteKanaForm);
}

export function submitKotobaAteSessionDraft(
  session: KotobaAteSession,
  acceptedWords: KotobaAteAcceptedWords,
  submittedAt: number,
): KotobaAteSubmission {
  if (!canInputKotobaAteSession(session)) {
    return { session, rejection: null };
  }
  const { problem } = session;
  const rejection = findKotobaAteDraftRejection(
    problem,
    session.puzzleState,
    acceptedWords,
  );
  if (rejection !== null) {
    return { session, rejection };
  }

  const puzzleState = submitKotobaAteDraft(session.puzzleState);
  const submitted = { ...session, puzzleState };
  if (isKotobaAteSolved(problem, puzzleState)) {
    return {
      session: { ...submitted, status: "cleared", clearedAt: submittedAt },
      rejection: null,
    };
  }
  return {
    session: isKotobaAteExhausted(problem, puzzleState)
      ? { ...submitted, exhaustedAt: submittedAt }
      : submitted,
    rejection: null,
  };
}

export function getKotobaAteSessionClock({
  status,
  startedAt,
  clearedAt,
  exhaustedAt,
}: KotobaAteSession): Pick<
  KotobaAteSession,
  "status" | "startedAt" | "clearedAt"
> {
  return { status, startedAt, clearedAt: clearedAt ?? exhaustedAt };
}

export function getKotobaAteSessionElapsedMs(
  session: KotobaAteSession,
  now: number,
): number {
  return getSessionElapsedMs(getKotobaAteSessionClock(session), now);
}

export function getKotobaAteSessionResult(
  session: KotobaAteSession,
): KotobaAteSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : { elapsedMs, guessCount: session.puzzleState.guesses.length };
}
