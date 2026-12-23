import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  type Make24Selection,
  pressMake24Card,
  pressMake24Operator,
  selectCombinedMake24Card,
} from "@/games/make-24/play/selection";
import type {
  Make24IdentifiedProblem,
  Make24ProblemIdentity,
} from "@/games/make-24/problem/problem";
import { selectMake24ProblemForDifficulty } from "@/games/make-24/problem-selection";
import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import {
  calculateMake24PlayScore,
  type Make24PlayScore,
  make24SpeedScoreRule,
} from "@/games/make-24/score";
import {
  canRestartMake24Session,
  canUndoMake24Session,
  combineMake24SessionCards,
  createMake24Session,
  getMake24SessionResult,
  type Make24Session,
  type Make24SessionResult,
  restartMake24Session,
  undoMake24Session,
} from "@/games/make-24/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  startPlaySession,
  type UndoableGamePlay,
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

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type Make24Operation = {
  id: number;
  type: "combined" | "division-by-zero";
  /** 後に選んだ札の場所。できた札もここに置かれる。 */
  cardIndex: number;
};

export type Make24Result = Make24SessionResult & {
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: Make24PlayScore;
};

export function createMake24Result(
  sessionResult: Make24SessionResult,
): Make24Result {
  return {
    ...sessionResult,
    speedRule: make24SpeedScoreRule,
    timeDeltaMs: calculateTimeDeltaMs(
      sessionResult.elapsedMs,
      make24SpeedScoreRule,
    ),
    score: calculateMake24PlayScore(sessionResult.elapsedMs),
  };
}

export type Make24Play = GamePlay<
  Make24Difficulty,
  Make24ProblemIdentity,
  Make24Session,
  Make24Result
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    cards: Make24Cards;
    selection: Make24Selection | null;
    operation: Make24Operation | null;
    pressCard: (cardIndex: number) => void;
    pressOperator: (operator: Make24Operator) => void;
  };

type Make24PlayState = {
  problemIdentity: Make24ProblemIdentity;
  session: Make24Session;
  progress: GameProgress;
  selection: Make24Selection | null;
  operation: Make24Operation | null;
};

function createPlayState(
  { problem, identity }: Make24IdentifiedProblem,
  startedAt: number,
): Make24PlayState {
  return {
    problemIdentity: identity,
    session: createMake24Session(problem, startedAt),
    progress: "playing",
    selection: null,
    operation: null,
  };
}

function combineSelectedCards(
  state: Make24PlayState,
  combination: Make24Combination,
  operationId: number,
  operatedAt: number,
): Make24PlayState {
  const { session, outcome } = combineMake24SessionCards(
    state.session,
    combination,
    operatedAt,
  );
  if (outcome === "ignored") {
    return state;
  }

  const cardIndex = combination.secondIndex;
  const operation = { id: operationId, type: outcome, cardIndex };
  return outcome === "division-by-zero"
    ? { ...state, operation }
    : {
        ...applyPlaySession(state, session),
        selection: selectCombinedMake24Card(session.puzzleState, cardIndex),
        operation,
      };
}

function pressCardInState(
  state: Make24PlayState,
  cardIndex: number,
  operationId: number,
  operatedAt: number,
): Make24PlayState {
  if (state.progress !== "playing") {
    return state;
  }

  const press = pressMake24Card(
    state.session.puzzleState,
    state.selection,
    cardIndex,
  );
  return press.type === "combine"
    ? combineSelectedCards(state, press.combination, operationId, operatedAt)
    : { ...state, selection: press.selection };
}

function rewindSession(
  state: Make24PlayState,
  session: Make24Session,
): Make24PlayState {
  return session === state.session
    ? state
    : {
        ...applyPlaySession(state, session),
        selection: null,
        operation: null,
      };
}

function selectProblem(
  difficulty: Make24Difficulty,
  avoidedProblemId: ProblemId | undefined,
): Make24IdentifiedProblem {
  return selectProblemAvoiding(
    (seed) => selectMake24ProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function useMake24Play(
  difficulty: Make24Difficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: Make24IdentifiedProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): Make24Play {
  const [play, setPlay] = useState(() =>
    restorePlayState("make-24", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    ),
  );
  useEffect(
    () => savePlayState("make-24", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, selection, operation } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(operation));

  const pressCard = useCallback((cardIndex: number) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      pressCardInState(current, cardIndex, operationId, operatedAt),
    );
  }, []);

  const pressOperator = useCallback((operator: Make24Operator) => {
    setPlay((current) =>
      current.progress === "playing"
        ? {
            ...current,
            selection: pressMake24Operator(current.selection, operator),
          }
        : current,
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      rewindSession(current, undoMake24Session(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      rewindSession(current, restartMake24Session(current.session)),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createMake24Session(current.session.problem, startedAt),
      ),
      selection: null,
      operation: null,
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

  const result = useMemo(() => {
    const sessionResult = getMake24SessionResult(session);
    return sessionResult ? createMake24Result(sessionResult) : null;
  }, [session]);

  return {
    difficulty,
    problemIdentity,
    session,
    status: session.status,
    progress,
    startedAt: session.startedAt,
    completedAt: session.clearedAt,
    elapsedMs,
    result,
    cards: session.puzzleState,
    selection,
    operation,
    canUndo: canUndoMake24Session(session),
    canRestart: canRestartMake24Session(session),
    pressCard,
    pressOperator,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
