import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import type {
  NumberSnakeProblemIdentity,
  NumberSnakeSolveWorkload,
} from "@/games/number-snake/problem/problem";
import type { NumberSnakePooledProblem } from "@/games/number-snake/problem/problem-pool";
import type {
  NumberSnakeBoard,
  NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { countNewNumberSnakeConnections } from "@/games/number-snake/puzzle/rules";
import {
  calculateNumberSnakePlayScore,
  calculateNumberSnakeSpeedScoreRule,
  type NumberSnakePlayScore,
} from "@/games/number-snake/score";
import {
  beginNumberSnakeSessionTrace,
  canRestartNumberSnakeSession,
  canUndoNumberSnakeSession,
  createNumberSnakeSession,
  endNumberSnakeSessionTrace,
  extendNumberSnakeSessionTrace,
  getNumberSnakeSessionCorrectionCount,
  getNumberSnakeSessionResult,
  type NumberSnakeSession,
  type NumberSnakeSessionResult,
  pressNumberSnakeSessionCell,
  restartNumberSnakeSession,
  selectNumberSnakeSessionNumber,
  takeNumberSnakeSessionSnapshot,
  undoNumberSnakeSession,
} from "@/games/number-snake/session/session";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type NumberSnakeOperation = { id: number } & (
  | {
      type: "placed";
      /** この操作でつながった組の数。 */
      connectionCount: number;
    }
  | { type: "removed" }
);

export type NumberSnakeResult = NumberSnakeSessionResult & {
  workload: NumberSnakeSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: NumberSnakePlayScore;
};

export function createNumberSnakeResult(
  sessionResult: NumberSnakeSessionResult,
  workload: NumberSnakeSolveWorkload,
): NumberSnakeResult {
  const speedRule = calculateNumberSnakeSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateNumberSnakePlayScore({ ...sessionResult, workload }),
  };
}

export type NumberSnakePlay = GamePlay<
  NumberSnakeDifficulty,
  NumberSnakeProblemIdentity,
  NumberSnakeSession,
  NumberSnakeResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: NumberSnakeBoard;
    numbers: NumberSnakeNumbers;
    selectedNumber: number | null;
    correctionCount: number;
    /** なぞりを始めたマスから進めないとき、ほかのマスにある続く数字。 */
    traceBlockedByNumber: number | null;
    operation: NumberSnakeOperation | null;
    pressCell: (cellIndex: number) => void;
    /** 始めるマスと、続けて入ったマス。 */
    beginTrace: (cellIndices: readonly number[]) => void;
    extendTrace: (cellIndices: readonly number[]) => void;
    endTrace: () => void;
    selectNumber: (number: number) => void;
  };

type NumberSnakePlayState = {
  problemIdentity: NumberSnakeProblemIdentity;
  workload: NumberSnakeSolveWorkload;
  session: NumberSnakeSession;
  progress: GameProgress;
  operation: NumberSnakeOperation | null;
};

function createPlayState(
  { problem, identity, workload }: NumberSnakePooledProblem,
  startedAt: number,
): NumberSnakePlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createNumberSnakeSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

/** 盤面の数字が変わらない操作には `null` を返す。 */
export function findNumberSnakeOperation(
  size: number,
  before: NumberSnakeNumbers,
  after: NumberSnakeNumbers,
  id: number,
): NumberSnakeOperation | null {
  const changedCellIndices = [...after.keys()].filter(
    (cellIndex) => after[cellIndex] !== before[cellIndex],
  );
  if (changedCellIndices.length === 0) {
    return null;
  }
  return changedCellIndices.some((cellIndex) => after[cellIndex] !== null)
    ? {
        id,
        type: "placed",
        connectionCount: countNewNumberSnakeConnections(size, before, after),
      }
    : { id, type: "removed" };
}

function applyBoardOperation(
  current: NumberSnakePlayState,
  operationId: number,
  operate: (session: NumberSnakeSession) => NumberSnakeSession,
): NumberSnakePlayState {
  const next = applyPlaySession(current, operate(current.session));
  const operation = findNumberSnakeOperation(
    current.session.problem.board.size,
    current.session.puzzleState,
    next.session.puzzleState,
    operationId,
  );
  return operation === null ? next : { ...next, operation };
}

function clearOperationIfChanged(
  current: NumberSnakePlayState,
  next: NumberSnakePlayState,
): NumberSnakePlayState {
  return next === current ? current : { ...next, operation: null };
}

const numberSnakePlayDefinition = defineGamePlay({
  gameId: "number-snake",
  createState: createPlayState,
  createHistoryEntry: takeNumberSnakeSessionSnapshot,
  replay: createReplay<NumberSnakePlayState>(createNumberSnakeSession, {
    operation: null,
  }),
  getSessionResult: getNumberSnakeSessionResult,
  createResult: (sessionResult, { workload }) =>
    createNumberSnakeResult(sessionResult, workload),
});

export function useNumberSnakePlay(
  difficulty: NumberSnakeDifficulty,
  pooledProblem: NumberSnakePooledProblem,
  problemId: ProblemId,
): NumberSnakePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(numberSnakePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(numberSnakePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;

  const nextOperationId = useRef(getNextOperationId(play.operation));

  const operateBoard = useCallback(
    (operate: (session: NumberSnakeSession) => NumberSnakeSession) => {
      const operationId = nextOperationId.current++;
      setPlay((current) => applyBoardOperation(current, operationId, operate));
    },
    [],
  );

  const pressCell = useCallback(
    (cellIndex: number) => {
      const operatedAt = Date.now();
      operateBoard((session) =>
        pressNumberSnakeSessionCell(session, cellIndex, operatedAt),
      );
    },
    [operateBoard],
  );

  const beginTrace = useCallback(
    (cellIndices: readonly number[]) => {
      const operatedAt = Date.now();
      operateBoard((session) =>
        beginNumberSnakeSessionTrace(session, cellIndices, operatedAt),
      );
    },
    [operateBoard],
  );

  const extendTrace = useCallback(
    (cellIndices: readonly number[]) => {
      const operatedAt = Date.now();
      operateBoard((session) =>
        extendNumberSnakeSessionTrace(session, cellIndices, operatedAt),
      );
    },
    [operateBoard],
  );

  const endTrace = useCallback(
    () => operateBoard(endNumberSnakeSessionTrace),
    [operateBoard],
  );

  const selectNumber = useCallback((number: number) => {
    setPlay((current) =>
      applyPlaySession(
        current,
        selectNumberSnakeSessionNumber(current.session, number),
      ),
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, undoNumberSnakeSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, restartNumberSnakeSession(current.session)),
      ),
    );
  }, []);

  return {
    ...gamePlay,
    board: session.problem.board,
    numbers: session.puzzleState,
    selectedNumber: session.selectedNumber,
    correctionCount: getNumberSnakeSessionCorrectionCount(session),
    traceBlockedByNumber: session.trace?.blockedByNumber ?? null,
    operation: play.operation,
    canUndo: canUndoNumberSnakeSession(session),
    canRestart: canRestartNumberSnakeSession(session),
    pressCell,
    beginTrace,
    extendTrace,
    endTrace,
    selectNumber,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
