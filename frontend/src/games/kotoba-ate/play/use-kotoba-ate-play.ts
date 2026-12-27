import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import { canReplaceKotobaAteDraft } from "@/games/kotoba-ate/play/draft-input";
import {
  KOTOBA_ATE_FIRST_ROW_KANA,
  type KotobaAteOperation,
  type KotobaAtePlayState,
  kotobaAtePlayStateCodec,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import {
  type KotobaAteDraftInput,
  useKotobaAteDraftInput,
} from "@/games/kotoba-ate/play/use-kotoba-ate-draft-input";
import type { KotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAtePooledProblem } from "@/games/kotoba-ate/problem/problem-pool";
import { selectKotobaAteProblemForDifficulty } from "@/games/kotoba-ate/problem-selection";
import type {
  KotobaAteDraft,
  KotobaAteSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  type KotobaAteMarkedWord,
  listKotobaAteMarkedWords,
  listKotobaAteOpenedKana,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  calculateKotobaAtePlayScore,
  calculateKotobaAteSpeedScoreRule,
  KOTOBA_ATE_TARGET_GUESS_COUNT,
  type KotobaAtePlayScore,
} from "@/games/kotoba-ate/score";
import {
  createKotobaAteSession,
  getKotobaAteSessionClock,
  getKotobaAteSessionResult,
  isKotobaAteSessionExhausted,
  type KotobaAteSession,
  type KotobaAteSessionResult,
} from "@/games/kotoba-ate/session/session";
import {
  completePlayClearAnimation,
  type GamePlay,
  startPlaySession,
  useSessionElapsedMs,
} from "@/games/play";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type KotobaAteResult = KotobaAteSessionResult & {
  wordLength: number;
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
  /** 始めから開いている文字。 */
  openedKana: KotobaAteSlots;
  markedWords: readonly KotobaAteMarkedWord[];
  latestSubmissionId: number | null;
  draft: KotobaAteDraft;
  exhausted: boolean;
  answerSpelling: string;
  operation: KotobaAteOperation | null;
  draftReplaceable: boolean;
  selectedRowKana: KotobaAteKana;
  selectRow: (rowKana: KotobaAteKana) => void;
  draftInput: KotobaAteDraftInput;
};

function createPlayState(
  { problem, identity, answerSpelling }: KotobaAtePooledProblem,
  startedAt: number,
): KotobaAtePlayState {
  return {
    problemIdentity: identity,
    answerSpelling,
    session: createKotobaAteSession(problem, startedAt),
    progress: "playing",
    operation: null,
    latestSubmissionId: null,
    repliedSubmittedAt: null,
    selectedRowKana: KOTOBA_ATE_FIRST_ROW_KANA,
  };
}

export function createKotobaAteResult(
  sessionResult: KotobaAteSessionResult,
  wordLength: number,
): KotobaAteResult {
  const reference = {
    targetGuessCount: KOTOBA_ATE_TARGET_GUESS_COUNT,
    wordLength,
  };
  const speedRule = calculateKotobaAteSpeedScoreRule(reference);
  return {
    ...sessionResult,
    wordLength,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateKotobaAtePlayScore({ ...sessionResult, ...reference }),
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
      {
        codec: kotobaAtePlayStateCodec,
        createHistoryEntry: null,
        getClockEndedAt: (session) =>
          getKotobaAteSessionClock(session).clearedAt,
      },
    ),
  );
  useEffect(
    () =>
      savePlayState("kotoba-ate", playProblemId, play, kotobaAtePlayStateCodec),
    [playProblemId, play],
  );
  const { session, problemIdentity, answerSpelling } = play;
  const { problem, puzzleState } = session;
  const clock = getKotobaAteSessionClock(session);
  const elapsedMs = useSessionElapsedMs({
    ...clock,
    // 当たりだけで時計が止まると、返事より先に当たりだと分かるので、外れでも返事の間は決定した時刻で止める。
    clearedAt: play.repliedSubmittedAt ?? clock.clearedAt,
  });
  const draftInput = useKotobaAteDraftInput(play.operation, setPlay);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createKotobaAteSession(current.session.problem, startedAt),
      ),
      operation: null,
      latestSubmissionId: null,
      repliedSubmittedAt: null,
      selectedRowKana: KOTOBA_ATE_FIRST_ROW_KANA,
    }));
  }, []);

  const selectRow = useCallback((selectedRowKana: KotobaAteKana) => {
    setPlay((current) => ({ ...current, selectedRowKana }));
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

  const openedKana = useMemo(() => listKotobaAteOpenedKana(problem), [problem]);
  const markedWords = useMemo(
    () => listKotobaAteMarkedWords(problem, puzzleState),
    [problem, puzzleState],
  );
  const result = useMemo(() => {
    const sessionResult = getKotobaAteSessionResult(session);
    return sessionResult
      ? createKotobaAteResult(sessionResult, session.problem.answer.length)
      : null;
  }, [session]);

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
    openedKana,
    markedWords,
    latestSubmissionId: play.latestSubmissionId,
    draft: puzzleState.draft,
    exhausted: isKotobaAteSessionExhausted(session),
    answerSpelling,
    operation: play.operation,
    draftReplaceable: canReplaceKotobaAteDraft(play),
    selectedRowKana: play.selectedRowKana,
    selectRow,
    draftInput,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
