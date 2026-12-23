import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  type Make24PlayState,
  make24PlayStateCodec,
} from "@/games/make-24/play/make-24-play-state";
import {
  createMake24CombinationOperation,
  type Make24Operation,
  type Make24Press,
  type Make24Selection,
  pressMake24Card,
  pressMake24Operator,
  selectCombinedMake24Card,
  selectUndoneMake24Card,
} from "@/games/make-24/play/press";
import type {
  Make24ProblemIdentity,
  Make24SolveWorkload,
} from "@/games/make-24/problem/problem";
import type { Make24PooledProblem } from "@/games/make-24/problem/problem-pool";
import { selectMake24ProblemForDifficulty } from "@/games/make-24/problem-selection";
import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import {
  calculateMake24PlayScore,
  calculateMake24SpeedScoreRule,
  type Make24PlayScore,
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

export type Make24Result = Make24SessionResult & {
  workload: Make24SolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: Make24PlayScore;
};

export function createMake24Result(
  sessionResult: Make24SessionResult,
  workload: Make24SolveWorkload,
): Make24Result {
  const speedRule = calculateMake24SpeedScoreRule(workload);
  const { elapsedMs } = sessionResult;
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(elapsedMs, speedRule),
    score: calculateMake24PlayScore({ elapsedMs, workload }),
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
    clearSelection: () => void;
  };

function createPlayState(
  { problem, identity, workload }: Make24PooledProblem,
  startedAt: number,
): Make24PlayState {
  return {
    problemIdentity: identity,
    workload,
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
  const cardsBefore = state.session.puzzleState;
  const { session, outcome } = combineMake24SessionCards(
    state.session,
    combination,
    operatedAt,
  );
  const operation = createMake24CombinationOperation(
    operationId,
    cardsBefore,
    combination,
    outcome,
  );
  return {
    ...applyPlaySession(state, session),
    selection:
      outcome === "combined"
        ? selectCombinedMake24Card(session.puzzleState, combination.secondIndex)
        : state.selection,
    operation,
  };
}

function applyPress(
  state: Make24PlayState,
  createPress: (state: Make24PlayState) => Make24Press,
  operationId: number,
  operatedAt: number,
): Make24PlayState {
  if (state.progress !== "playing") {
    return state;
  }

  const press = createPress(state);
  switch (press.type) {
    case "select":
      return { ...state, selection: press.selection };
    case "refuse":
      return { ...state, operation: { id: operationId, type: press.reason } };
    case "combine":
      return combineSelectedCards(
        state,
        press.combination,
        operationId,
        operatedAt,
      );
  }
}

function rewindSession(
  state: Make24PlayState,
  session: Make24Session,
  selection: Make24Selection | null,
): Make24PlayState {
  return session === state.session
    ? state
    : {
        ...applyPlaySession(state, session),
        selection,
        operation: null,
      };
}

export function selectMake24PlayProblem(
  difficulty: Make24Difficulty,
  avoidedProblemId: ProblemId | undefined,
): Make24PooledProblem {
  return selectProblemAvoiding(
    (seed) => selectMake24ProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function useMake24Play(
  difficulty: Make24Difficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: Make24PooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): Make24Play {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "make-24",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ??
            selectMake24PlayProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      {
        codec: make24PlayStateCodec,
        createHistoryEntry: ({ puzzleState }) => puzzleState,
      },
    ),
  );
  useEffect(
    () => savePlayState("make-24", playProblemId, play, make24PlayStateCodec),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload, selection, operation } =
    play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(operation));

  const press = useCallback(
    (createPress: (state: Make24PlayState) => Make24Press) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyPress(current, createPress, operationId, operatedAt),
      );
    },
    [],
  );

  const pressCard = useCallback(
    (cardIndex: number) => {
      press((state) =>
        pressMake24Card(state.session.puzzleState, state.selection, cardIndex),
      );
    },
    [press],
  );

  const pressOperator = useCallback(
    (operator: Make24Operator) => {
      press((state) =>
        pressMake24Operator(
          state.session.puzzleState,
          state.selection,
          operator,
        ),
      );
    },
    [press],
  );

  const clearSelection = useCallback(() => {
    setPlay((current) =>
      current.selection === null ? current : { ...current, selection: null },
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) => {
      const session = undoMake24Session(current.session);
      return rewindSession(
        current,
        session,
        selectUndoneMake24Card(
          current.session.puzzleState,
          session.puzzleState,
        ),
      );
    });
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      rewindSession(current, restartMake24Session(current.session), null),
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
        selectMake24PlayProblem(difficulty, createProblemId(problemIdentity)),
        Date.now(),
      ),
    );
  }, [difficulty, problemIdentity]);

  const completeClearAnimation = useCallback(() => {
    setPlay(completePlayClearAnimation);
  }, []);

  const result = useMemo(() => {
    const sessionResult = getMake24SessionResult(session);
    return sessionResult ? createMake24Result(sessionResult, workload) : null;
  }, [session, workload]);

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
    clearSelection,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
