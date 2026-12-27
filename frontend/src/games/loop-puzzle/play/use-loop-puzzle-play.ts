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
import type {
  LoopPuzzleCycleDirection,
  LoopPuzzleInputMode,
} from "@/games/loop-puzzle/puzzle/transitions";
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
  type PlayStateCodec,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import { isRecordObject } from "@/lib/type-guards";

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
    inputMode: LoopPuzzleInputMode;
    toggleCrossInput: () => void;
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
  inputMode: LoopPuzzleInputMode;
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
    inputMode: "line",
  };
}

// 切り替えを持たない保存も、盤面を捨てずに、線を引く側から続ける。
const playStateCodec: PlayStateCodec<LoopPuzzlePlayState> = {
  serialize: (state) => state,
  deserialize(value) {
    return isRecordObject(value)
      ? ({
          ...value,
          inputMode: value.inputMode === "cross" ? "cross" : "line",
        } as LoopPuzzlePlayState)
      : null;
  },
};

function applyBoardOperation(
  state: LoopPuzzlePlayState,
  operate: (
    session: LoopPuzzleSession,
    inputMode: LoopPuzzleInputMode,
  ) => LoopPuzzleSession,
): LoopPuzzlePlayState {
  if (state.progress !== "playing") {
    return state;
  }
  const next = applyPlaySession(state, operate(state.session, state.inputMode));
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

function toggleCrossInputInPlay(
  state: LoopPuzzlePlayState,
): LoopPuzzlePlayState {
  return state.progress === "playing"
    ? {
        ...state,
        // 1回のなぞりに線と×が混ざらないよう、なぞりの途中ならそこまでで終える。
        session: endLoopPuzzleSessionStroke(state.session),
        inputMode: state.inputMode === "cross" ? "line" : "cross",
      }
    : state;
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
      {
        codec: playStateCodec,
        createHistoryEntry: (session) => session.puzzleState,
      },
    ),
  );
  useEffect(
    () => savePlayState("loop-puzzle", playProblemId, play, playStateCodec),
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
        inputMode: LoopPuzzleInputMode,
      ) => LoopPuzzleSession,
    ) => {
      const operatedAt = Date.now();
      setPlay((current) =>
        applyBoardOperation(current, (session, inputMode) =>
          operate(session, operatedAt, inputMode),
        ),
      );
    },
    [],
  );

  const cycleEdge = useCallback(
    (edge: number, direction: LoopPuzzleCycleDirection) =>
      operateBoard((session, operatedAt, inputMode) =>
        cycleLoopPuzzleSessionEdge(
          session,
          edge,
          direction,
          operatedAt,
          inputMode,
        ),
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
      operateBoard((session, operatedAt, inputMode) =>
        moveLoopPuzzleSessionStroke(session, dot, operatedAt, inputMode),
      ),
    [operateBoard],
  );

  const endStroke = useCallback(
    () => operateBoard(endLoopPuzzleSessionStroke),
    [operateBoard],
  );

  const toggleCrossInput = useCallback(() => {
    setPlay(toggleCrossInputInPlay);
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationsIfChanged(
        current,
        applyPlaySession(current, undoLoopPuzzleSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = clearOperationsIfChanged(
        current,
        applyPlaySession(current, restartLoopPuzzleSession(current.session)),
      );
      return next === current ? current : { ...next, inputMode: "line" };
    });
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createLoopPuzzleSession(current.session.problem, startedAt),
      ),
      operations: [],
      inputMode: "line",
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
    inputMode: play.inputMode,
    canUndo: canUndoLoopPuzzleSession(session),
    canRestart: canRestartLoopPuzzleSession(session),
    toggleCrossInput,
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
