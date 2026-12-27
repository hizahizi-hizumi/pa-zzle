import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useState } from "react";
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import type {
  LoopPuzzleProblemIdentity,
  LoopPuzzleSolveWorkload,
} from "@/games/loop-puzzle/problem/problem";
import type { LoopPuzzlePooledProblem } from "@/games/loop-puzzle/problem/problem-pool";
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

function clearOperationsIfChanged(
  current: LoopPuzzlePlayState,
  next: LoopPuzzlePlayState,
): LoopPuzzlePlayState {
  return next === current ? current : { ...next, operations: [] };
}

const loopPuzzlePlayDefinition = defineGamePlay({
  gameId: "loop-puzzle",
  createState: createPlayState,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<LoopPuzzlePlayState>(createLoopPuzzleSession, {
    operations: [],
  }),
  getSessionResult: getLoopPuzzleSessionResult,
  createResult: (sessionResult, { workload }) =>
    createLoopPuzzleResult(sessionResult, workload),
});

export function useLoopPuzzlePlay(
  difficulty: LoopPuzzleDifficulty,
  pooledProblem: LoopPuzzlePooledProblem,
  problemId: ProblemId,
): LoopPuzzlePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(loopPuzzlePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(loopPuzzlePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const { board } = session.problem;
  const edgeStates = session.puzzleState;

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

  const boardStatus = useMemo(
    () => inspectLoopPuzzleBoard(board, edgeStates),
    [board, edgeStates],
  );

  return {
    ...gamePlay,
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
  };
}

export const _private = { createPlayState };
