import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import {
  type KotobaAteOperation,
  type KotobaAtePlayState,
  kotobaAtePlayStateCodec,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { loadKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words-loader";
import type { KotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAtePooledProblem } from "@/games/kotoba-ate/problem/problem-pool";
import { selectKotobaAteProblemForDifficulty } from "@/games/kotoba-ate/problem-selection";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  type KotobaAteMark,
  type KotobaAteMarkedWord,
  listKotobaAteMarkedWords,
} from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";
import {
  calculateKotobaAtePlayScore,
  calculateKotobaAteSpeedScoreRule,
  type KotobaAtePlayScore,
} from "@/games/kotoba-ate/score";
import {
  appendKotobaAteSessionKana,
  canInputKotobaAteSession,
  changeLastKotobaAteSessionKanaForm,
  createKotobaAteSession,
  eraseKotobaAteSessionKana,
  getKotobaAteSessionClock,
  getKotobaAteSessionResult,
  isKotobaAteSessionExhausted,
  type KotobaAteSession,
  type KotobaAteSessionResult,
  submitKotobaAteSessionDraft,
} from "@/games/kotoba-ate/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  startPlaySession,
  useSessionElapsedMs,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type KotobaAteResult = KotobaAteSessionResult & {
  targetGuessCount: number;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: KotobaAtePlayScore;
};

export type KotobaAtePlay = GamePlay<
  KotobaAteDifficulty,
  KotobaAteProblemIdentity,
  KotobaAteSession,
  KotobaAteResult
> & {
  markedWords: readonly KotobaAteMarkedWord[];
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  draft: string;
  exhausted: boolean;
  answerSpelling: string;
  operation: KotobaAteOperation | null;
  waitingForDictionary: boolean;
  appendKana: (kana: string) => void;
  eraseKana: () => void;
  changeLastKanaForm: () => void;
  submitDraft: () => void;
};

const everyWord: KotobaAteAcceptedWords = { has: () => true };

function createPlayState(
  {
    problem,
    identity,
    answerSpelling,
    targetGuessCount,
  }: KotobaAtePooledProblem,
  startedAt: number,
): KotobaAtePlayState {
  return {
    problemIdentity: identity,
    answerSpelling,
    targetGuessCount,
    session: createKotobaAteSession(problem, startedAt),
    progress: "playing",
    operation: null,
    waitingSubmittedAt: null,
  };
}

export function createKotobaAteResult(
  sessionResult: KotobaAteSessionResult,
  targetGuessCount: number,
): KotobaAteResult {
  const speedRule = calculateKotobaAteSpeedScoreRule(targetGuessCount);
  return {
    ...sessionResult,
    targetGuessCount,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateKotobaAtePlayScore({ ...sessionResult, targetGuessCount }),
  };
}

function selectProblem(
  difficulty: KotobaAteDifficulty,
  avoidedProblemId: ProblemId | undefined,
): KotobaAtePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectKotobaAteProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function editDraft(
  current: KotobaAtePlayState,
  session: KotobaAteSession,
): KotobaAtePlayState {
  return session === current.session
    ? current
    : { ...current, session, operation: null, waitingSubmittedAt: null };
}

function submitDraft(
  current: KotobaAtePlayState,
  acceptedWords: KotobaAteAcceptedWords,
  submittedAt: number,
  operationId: number,
): KotobaAtePlayState {
  const { session, rejection } = submitKotobaAteSessionDraft(
    current.session,
    acceptedWords,
    submittedAt,
  );
  const settled = { ...current, waitingSubmittedAt: null };
  if (rejection !== null) {
    return {
      ...settled,
      operation: { id: operationId, type: "rejected", reason: rejection },
    };
  }
  return session === current.session
    ? current
    : {
        ...applyPlaySession(settled, session),
        operation: { id: operationId, type: "submitted" },
      };
}

// 文字が足りない言葉や入れ直しは辞書が無くても分かるので、辞書を待たずに返す。
function waitForDictionary(
  current: KotobaAtePlayState,
  submittedAt: number,
  operationId: number,
): KotobaAtePlayState {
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
    : submitDraft(current, everyWord, submittedAt, operationId);
}

export function useKotobaAtePlay(
  difficulty: KotobaAteDifficulty,
  initialProblem?: KotobaAtePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): KotobaAtePlay {
  const [play, setPlay] = useState<KotobaAtePlayState>(() =>
    restorePlayState(
      "kotoba-ate",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      kotobaAtePlayStateCodec,
    ),
  );
  useEffect(
    () =>
      savePlayState("kotoba-ate", playProblemId, play, kotobaAtePlayStateCodec),
    [playProblemId, play],
  );
  const { session, problemIdentity, answerSpelling, targetGuessCount } = play;
  const { problem, puzzleState } = session;
  const elapsedMs = useSessionElapsedMs(getKotobaAteSessionClock(session));
  const nextOperationId = useRef(getNextOperationId(play.operation));
  const acceptedWordsRef = useRef<KotobaAteAcceptedWords | null>(null);

  const loadDictionary = useCallback(() => {
    loadKotobaAteAcceptedWords().then(
      function settleWaitingSubmission(acceptedWords) {
        acceptedWordsRef.current = acceptedWords;
        const id = nextOperationId.current++;
        setPlay((current) =>
          current.waitingSubmittedAt === null
            ? current
            : submitDraft(
                current,
                acceptedWords,
                current.waitingSubmittedAt,
                id,
              ),
        );
      },
      function rejectWaitingSubmission() {
        const id = nextOperationId.current++;
        setPlay((current) =>
          current.waitingSubmittedAt === null
            ? current
            : {
                ...current,
                waitingSubmittedAt: null,
                operation: {
                  id,
                  type: "rejected",
                  reason: "dictionary-unavailable",
                },
              },
        );
      },
    );
  }, []);

  useEffect(() => {
    loadDictionary();
  }, [loadDictionary]);

  const appendKana = useCallback((kana: string) => {
    setPlay((current) =>
      editDraft(current, appendKotobaAteSessionKana(current.session, kana)),
    );
  }, []);

  const eraseKana = useCallback(() => {
    setPlay((current) =>
      editDraft(current, eraseKotobaAteSessionKana(current.session)),
    );
  }, []);

  const changeLastKanaForm = useCallback(() => {
    setPlay((current) =>
      editDraft(current, changeLastKotobaAteSessionKanaForm(current.session)),
    );
  }, []);

  const submit = useCallback(() => {
    const submittedAt = Date.now();
    const id = nextOperationId.current++;
    const acceptedWords = acceptedWordsRef.current;
    if (acceptedWords !== null) {
      setPlay((current) =>
        submitDraft(current, acceptedWords, submittedAt, id),
      );
      return;
    }
    setPlay((current) => waitForDictionary(current, submittedAt, id));
    loadDictionary();
  }, [loadDictionary]);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createKotobaAteSession(current.session.problem, startedAt),
      ),
      operation: null,
      waitingSubmittedAt: null,
    }));
  }, []);

  const startNewProblem = useCallback(() => {
    setPlay(
      createPlayState(
        selectProblem(difficulty, createProblemId(problemIdentity)),
        Date.now(),
      ),
    );
  }, [difficulty, problemIdentity]);

  const completeClearAnimation = useCallback(() => {
    setPlay(completePlayClearAnimation);
  }, []);

  const markedWords = useMemo(
    () => listKotobaAteMarkedWords(problem, puzzleState),
    [problem, puzzleState],
  );
  const kanaMarks = useMemo(
    () => collectKotobaAteKanaMarks(markedWords),
    [markedWords],
  );
  const result = useMemo(() => {
    const sessionResult = getKotobaAteSessionResult(session);
    return sessionResult
      ? createKotobaAteResult(sessionResult, targetGuessCount)
      : null;
  }, [session, targetGuessCount]);

  return {
    difficulty,
    problemIdentity,
    session,
    status: session.status,
    progress: play.progress,
    startedAt: session.startedAt,
    completedAt: session.clearedAt,
    elapsedMs,
    result,
    markedWords,
    kanaMarks,
    draft: puzzleState.draft,
    exhausted: isKotobaAteSessionExhausted(session),
    answerSpelling,
    operation: play.operation,
    waitingForDictionary: play.waitingSubmittedAt !== null,
    appendKana,
    eraseKana,
    changeLastKanaForm,
    submitDraft: submit,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
