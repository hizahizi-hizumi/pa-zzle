import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { isRecordObject } from "@pa-zzle/shared/type-guards";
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
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import type { PlayStateCodec } from "@/games/play-state-persistence";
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

function clearOperationsIfChanged(
  current: LoopPuzzlePlayState,
  next: LoopPuzzlePlayState,
): LoopPuzzlePlayState {
  return next === current ? current : { ...next, operations: [] };
}

const loopPuzzlePlayDefinition = defineGamePlay({
  gameId: "loop-puzzle",
  createState: createPlayState,
  codec: playStateCodec,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<LoopPuzzlePlayState>(createLoopPuzzleSession, {
    operations: [],
    inputMode: "line",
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
  };
}

export const _private = { createPlayState };
