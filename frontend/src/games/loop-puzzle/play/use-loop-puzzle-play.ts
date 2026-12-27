import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import type {
  LoopPuzzleProblemIdentity,
  LoopPuzzleSolveWorkload,
} from "@/games/loop-puzzle/problem/problem";
import type { LoopPuzzlePooledProblem } from "@/games/loop-puzzle/problem/problem-pool";
import { selectLoopPuzzleProblemForDifficulty } from "@/games/loop-puzzle/problem-selection";
import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  inspectLoopPuzzleBoard,
  type LoopPuzzleBoardStatus,
} from "@/games/loop-puzzle/puzzle/rules";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";
import {
  calculateLoopPuzzlePlayScore,
  calculateLoopPuzzleSpeedScoreRule,
  type LoopPuzzlePlayScore,
} from "@/games/loop-puzzle/score";
import {
  followLoopPuzzleOperations,
  type LoopPuzzleOperation,
} from "@/games/loop-puzzle/session/operation";
import {
  beginLoopPuzzleSessionStroke,
  canRestartLoopPuzzleSession,
  canUndoLoopPuzzleSession,
  createLoopPuzzleSession,
  cycleLoopPuzzleSessionEdge,
  endLoopPuzzleSessionStroke,
  getLoopPuzzleSessionResult,
  type LoopPuzzleSession,
  type LoopPuzzleSessionResult,
  moveLoopPuzzleSessionStroke,
  restartLoopPuzzleSession,
  undoLoopPuzzleSession,
} from "@/games/loop-puzzle/session/session";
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
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type LoopPuzzleResult = LoopPuzzleSessionResult & {
  workload: LoopPuzzleSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: LoopPuzzlePlayScore;
};

export function createLoopPuzzleResult(
  sessionResult: LoopPuzzleSessionResult,
  workload: LoopPuzzleSolveWorkload,
): LoopPuzzleResult {
  const speedRule = calculateLoopPuzzleSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateLoopPuzzlePlayScore({
      elapsedMs: sessionResult.elapsedMs,
      workload,
    }),
  };
}

export type LoopPuzzlePlay = GamePlay<
  LoopPuzzleDifficulty,
  LoopPuzzleProblemIdentity,
  LoopPuzzleSession,
  LoopPuzzleResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: LoopPuzzleBoard;
    edgeStates: LoopPuzzleEdgeStates;
    boardStatus: LoopPuzzleBoardStatus;
    /** 直前の入力で変わった辺の知らせ。 */
    operations: readonly LoopPuzzleOperation[];
    cycleEdge: (edge: number, direction: LoopPuzzleCycleDirection) => void;
    beginStroke: (dot: number) => void;
    moveStroke: (dot: number) => void;
    endStroke: () => void;
  };

type LoopPuzzlePlayState = {
  problemIdentity: LoopPuzzleProblemIdentity;
  workload: LoopPuzzleSolveWorkload;
  session: LoopPuzzleSession;
  progress: GameProgress;
  operations: readonly LoopPuzzleOperation[];
};

function createPlayState(
  { problem, identity, workload }: LoopPuzzlePooledProblem,
  startedAt: number,
): LoopPuzzlePlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createLoopPuzzleSession(problem, startedAt),
    progress: "playing",
    operations: [],
  };
}

function applyBoardOperation(
  state: LoopPuzzlePlayState,
  operate: (session: LoopPuzzleSession) => LoopPuzzleSession,
): LoopPuzzlePlayState {
  if (state.progress !== "playing") {
    return state;
  }
  const next = applyPlaySession(state, operate(state.session));
  if (next === state) {
    return state;
  }
  return {
    ...next,
    operations: followLoopPuzzleOperations(
      state.operations,
      state.session,
      next.session,
    ),
  };
}

function selectProblem(
  difficulty: LoopPuzzleDifficulty,
  avoidedProblemId: ProblemId | undefined,
): LoopPuzzlePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectLoopPuzzleProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function clearOperationsIfChanged(
  current: LoopPuzzlePlayState,
  next: LoopPuzzlePlayState,
): LoopPuzzlePlayState {
  return next === current ? current : { ...next, operations: [] };
}

export function useLoopPuzzlePlay(
  difficulty: LoopPuzzleDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: LoopPuzzlePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): LoopPuzzlePlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "loop-puzzle",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      { createHistoryEntry: (session) => session.puzzleState },
    ),
  );
  useEffect(
    () => savePlayState("loop-puzzle", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const { board } = session.problem;
  const edgeStates = session.puzzleState;
  const elapsedMs = useSessionElapsedMs(session);

  const operateBoard = useCallback(
    (
      operate: (
        session: LoopPuzzleSession,
        operatedAt: number,
      ) => LoopPuzzleSession,
    ) => {
      const operatedAt = Date.now();
      setPlay((current) =>
        applyBoardOperation(current, (session) => operate(session, operatedAt)),
      );
    },
    [],
  );

  const cycleEdge = useCallback(
    (edge: number, direction: LoopPuzzleCycleDirection) =>
      operateBoard((session, operatedAt) =>
        cycleLoopPuzzleSessionEdge(session, edge, direction, operatedAt),
      ),
    [operateBoard],
  );

  const beginStroke = useCallback(
    (dot: number) =>
      operateBoard((session) => beginLoopPuzzleSessionStroke(session, dot)),
    [operateBoard],
  );

  const moveStroke = useCallback(
    (dot: number) =>
      operateBoard((session, operatedAt) =>
        moveLoopPuzzleSessionStroke(session, dot, operatedAt),
      ),
    [operateBoard],
  );

  const endStroke = useCallback(
    () => operateBoard(endLoopPuzzleSessionStroke),
    [operateBoard],
  );

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationsIfChanged(
        current,
        applyPlaySession(current, undoLoopPuzzleSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      clearOperationsIfChanged(
        current,
        applyPlaySession(current, restartLoopPuzzleSession(current.session)),
      ),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createLoopPuzzleSession(current.session.problem, startedAt),
      ),
      operations: [],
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

  const boardStatus = useMemo(
    () => inspectLoopPuzzleBoard(board, edgeStates),
    [board, edgeStates],
  );

  const result = useMemo(() => {
    const sessionResult = getLoopPuzzleSessionResult(session);
    return sessionResult
      ? createLoopPuzzleResult(sessionResult, workload)
      : null;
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
    board,
    edgeStates,
    boardStatus,
    operations: play.operations,
    canUndo: canUndoLoopPuzzleSession(session),
    canRestart: canRestartLoopPuzzleSession(session),
    cycleEdge,
    beginStroke,
    moveStroke,
    endStroke,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
