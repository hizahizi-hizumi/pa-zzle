import { useCallback, useEffect, useMemo, useState } from "react";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import type {
  PearlLoopProblemIdentity,
  PearlLoopSolveWorkload,
} from "@/games/pearl-loop/problem/problem";
import type { PearlLoopPooledProblem } from "@/games/pearl-loop/problem/problem-pool";
import { selectPearlLoopProblemForDifficulty } from "@/games/pearl-loop/problem-selection";
import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  inspectPearlLoopBoard,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import {
  calculatePearlLoopPlayScore,
  calculatePearlLoopSpeedScoreRule,
  type PearlLoopPlayScore,
} from "@/games/pearl-loop/score";
import {
  beginPearlLoopSessionStroke,
  cancelPearlLoopSessionStroke,
  canRestartPearlLoopSession,
  canUndoPearlLoopSession,
  createPearlLoopSession,
  cyclePearlLoopSessionEdge,
  endPearlLoopSessionStroke,
  getPearlLoopSessionResult,
  listPearlLoopErasingEdges,
  movePearlLoopSessionStroke,
  type PearlLoopSession,
  type PearlLoopSessionResult,
  restartPearlLoopSession,
  tapPearlLoopSessionEdge,
  undoPearlLoopSession,
} from "@/games/pearl-loop/session/session";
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
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type PearlLoopResult = PearlLoopSessionResult & {
  workload: PearlLoopSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: PearlLoopPlayScore;
};

export function createPearlLoopResult(
  sessionResult: PearlLoopSessionResult,
  workload: PearlLoopSolveWorkload,
): PearlLoopResult {
  const speedRule = calculatePearlLoopSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculatePearlLoopPlayScore({
      elapsedMs: sessionResult.elapsedMs,
      workload,
    }),
  };
}

export type PearlLoopPlay = GamePlay<
  PearlLoopDifficulty,
  PearlLoopProblemIdentity,
  PearlLoopSession,
  PearlLoopResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: PearlLoopBoard;
    edgeStates: PearlLoopEdgeStates;
    boardStatus: PearlLoopBoardStatus;
    erasingEdges: readonly number[];
    tapEdge: (edge: number) => void;
    cycleEdge: (edge: number) => void;
    beginStroke: (cell: number) => void;
    moveStroke: (cell: number) => void;
    endStroke: () => void;
    cancelStroke: () => void;
  };

type PearlLoopPlayState = {
  problemIdentity: PearlLoopProblemIdentity;
  workload: PearlLoopSolveWorkload;
  session: PearlLoopSession;
  progress: GameProgress;
};

function createPlayState(
  { problem, identity, workload }: PearlLoopPooledProblem,
  startedAt: number,
): PearlLoopPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createPearlLoopSession(problem, startedAt),
    progress: "playing",
  };
}

function selectProblem(
  difficulty: PearlLoopDifficulty,
  avoidedProblemId: ProblemId | undefined,
): PearlLoopPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectPearlLoopProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function usePearlLoopPlay(
  difficulty: PearlLoopDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: PearlLoopPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): PearlLoopPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState("pearl-loop", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    ),
  );
  useEffect(
    () => savePlayState("pearl-loop", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const { board } = session.problem;
  const elapsedMs = useSessionElapsedMs(session);

  const operate = useCallback(
    (change: (current: PearlLoopSession) => PearlLoopSession) => {
      setPlay((current) => applyPlaySession(current, change(current.session)));
    },
    [],
  );

  const tapEdge = useCallback(
    (edge: number) => {
      const operatedAt = Date.now();
      operate((current) => tapPearlLoopSessionEdge(current, edge, operatedAt));
    },
    [operate],
  );

  const cycleEdge = useCallback(
    (edge: number) => {
      const operatedAt = Date.now();
      operate((current) =>
        cyclePearlLoopSessionEdge(current, edge, operatedAt),
      );
    },
    [operate],
  );

  const beginStroke = useCallback(
    (cell: number) =>
      operate((current) => beginPearlLoopSessionStroke(current, cell)),
    [operate],
  );

  const moveStroke = useCallback(
    (cell: number) => {
      const operatedAt = Date.now();
      operate((current) =>
        movePearlLoopSessionStroke(current, cell, operatedAt),
      );
    },
    [operate],
  );

  const endStroke = useCallback(
    () => operate(endPearlLoopSessionStroke),
    [operate],
  );

  const cancelStroke = useCallback(
    () => operate(cancelPearlLoopSessionStroke),
    [operate],
  );

  const undo = useCallback(() => operate(undoPearlLoopSession), [operate]);

  const restart = useCallback(
    () => operate(restartPearlLoopSession),
    [operate],
  );

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) =>
      startPlaySession(
        current,
        createPearlLoopSession(current.session.problem, startedAt),
      ),
    );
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
    () => inspectPearlLoopBoard(board, session.puzzleState),
    [board, session.puzzleState],
  );

  const result = useMemo(() => {
    const sessionResult = getPearlLoopSessionResult(session);
    return sessionResult
      ? createPearlLoopResult(sessionResult, workload)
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
    edgeStates: session.puzzleState,
    boardStatus,
    erasingEdges: listPearlLoopErasingEdges(session),
    canUndo: canUndoPearlLoopSession(session),
    canRestart: canRestartPearlLoopSession(session),
    tapEdge,
    cycleEdge,
    beginStroke,
    moveStroke,
    endStroke,
    cancelStroke,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
