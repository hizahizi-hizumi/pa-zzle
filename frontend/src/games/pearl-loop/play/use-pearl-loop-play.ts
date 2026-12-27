import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import type {
  PearlLoopPlayWorkload,
  PearlLoopProblemIdentity,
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
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type PearlLoopResult = PearlLoopSessionResult & {
  workload: PearlLoopPlayWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: PearlLoopPlayScore;
};

export function createPearlLoopResult(
  sessionResult: PearlLoopSessionResult,
  workload: PearlLoopPlayWorkload,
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

/**
 * 今の盤面が、どうして今の姿になったか。
 * `operated` は、盤面をなぞったり押したりした結果。`returned` は、待った・盤面を戻す・打ち切られたなぞりなどで、
 * 前の盤面や何も引いていない盤面にした結果。
 */
export type PearlLoopBoardOrigin = "operated" | "returned";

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
    boardOrigin: PearlLoopBoardOrigin;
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
  workload: PearlLoopPlayWorkload;
  session: PearlLoopSession;
  boardOrigin: PearlLoopBoardOrigin;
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
    boardOrigin: "returned",
    progress: "playing",
  };
}

function changeSession(
  play: PearlLoopPlayState,
  session: PearlLoopSession,
  boardOrigin: PearlLoopBoardOrigin,
): PearlLoopPlayState {
  return session === play.session
    ? play
    : applyPlaySession({ ...play, boardOrigin }, session);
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
    restorePlayState(
      "pearl-loop",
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
    () => savePlayState("pearl-loop", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const { board } = session.problem;
  const elapsedMs = useSessionElapsedMs(session);

  const operate = useCallback(
    (change: (current: PearlLoopSession) => PearlLoopSession) => {
      setPlay((current) =>
        changeSession(current, change(current.session), "operated"),
      );
    },
    [],
  );

  const returnBoard = useCallback(
    (change: (current: PearlLoopSession) => PearlLoopSession) => {
      setPlay((current) =>
        changeSession(current, change(current.session), "returned"),
      );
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
    () => returnBoard(cancelPearlLoopSessionStroke),
    [returnBoard],
  );

  const undo = useCallback(
    () => returnBoard(undoPearlLoopSession),
    [returnBoard],
  );

  const restart = useCallback(
    () => returnBoard(restartPearlLoopSession),
    [returnBoard],
  );

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createPearlLoopSession(current.session.problem, startedAt),
      ),
      boardOrigin: "returned",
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
    boardOrigin: play.boardOrigin,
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
