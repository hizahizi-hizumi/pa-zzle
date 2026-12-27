import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useState } from "react";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import type {
  PearlLoopPlayWorkload,
  PearlLoopProblemIdentity,
} from "@/games/pearl-loop/problem/problem";
import type { PearlLoopPooledProblem } from "@/games/pearl-loop/problem/problem-pool";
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
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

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

const pearlLoopPlayDefinition = defineGamePlay({
  gameId: "pearl-loop",
  createState: createPlayState,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<PearlLoopPlayState>(createPearlLoopSession, {
    boardOrigin: "returned",
  }),
  getSessionResult: getPearlLoopSessionResult,
  createResult: (sessionResult, { workload }) =>
    createPearlLoopResult(sessionResult, workload),
});

export function usePearlLoopPlay(
  difficulty: PearlLoopDifficulty,
  pooledProblem: PearlLoopPooledProblem,
  problemId: ProblemId,
): PearlLoopPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(pearlLoopPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(pearlLoopPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const { board } = session.problem;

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

  const boardStatus = useMemo(
    () => inspectPearlLoopBoard(board, session.puzzleState),
    [board, session.puzzleState],
  );

  return {
    ...gamePlay,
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
  };
}

export const _private = { createPlayState };
