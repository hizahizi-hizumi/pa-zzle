import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useState } from "react";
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
import type { GamePlay } from "@/games/play";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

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

const kotobaAtePlayDefinition = defineGamePlay({
  gameId: "kotoba-ate",
  createState: createPlayState,
  codec: kotobaAtePlayStateCodec,
  createHistoryEntry: null,
  getClockEndedAt: (session) => getKotobaAteSessionClock(session).clearedAt,
  replay: createReplay<KotobaAtePlayState>(createKotobaAteSession, {
    operation: null,
    latestSubmissionId: null,
    repliedSubmittedAt: null,
    selectedRowKana: KOTOBA_ATE_FIRST_ROW_KANA,
  }),
  getClock({ session, repliedSubmittedAt }) {
    const clock = getKotobaAteSessionClock(session);
    return {
      ...clock,
      // 当たりだけで時計が止まると、返事より先に当たりだと分かるので、外れでも返事の間は決定した時刻で止める。
      clearedAt: repliedSubmittedAt ?? clock.clearedAt,
    };
  },
  getSessionResult: getKotobaAteSessionResult,
  createResult: (sessionResult, { session }) =>
    createKotobaAteResult(sessionResult, session.problem.answer.length),
});

export function useKotobaAtePlay(
  difficulty: KotobaAteDifficulty,
  pooledProblem: KotobaAtePooledProblem,
  problemId: ProblemId,
): KotobaAtePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(kotobaAtePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(kotobaAtePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, answerSpelling } = play;
  const { problem, puzzleState } = session;
  const draftInput = useKotobaAteDraftInput(play.operation, setPlay);

  const selectRow = useCallback((selectedRowKana: KotobaAteKana) => {
    setPlay((current) => ({ ...current, selectedRowKana }));
  }, []);

  const openedKana = useMemo(() => listKotobaAteOpenedKana(problem), [problem]);
  const markedWords = useMemo(
    () => listKotobaAteMarkedWords(problem, puzzleState),
    [problem, puzzleState],
  );

  return {
    ...gamePlay,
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
  };
}

export const _private = { createPlayState };
