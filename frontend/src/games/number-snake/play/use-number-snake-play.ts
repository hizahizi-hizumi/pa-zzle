import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import type {
  NumberSnakeProblemIdentity,
  NumberSnakeSolveWorkload,
} from "@/games/number-snake/problem/problem";
import type { NumberSnakePooledProblem } from "@/games/number-snake/problem/problem-pool";
import { selectNumberSnakeProblemForDifficulty } from "@/games/number-snake/problem-selection";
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
  getNumberSnakeSessionResult,
  type NumberSnakeSession,
  type NumberSnakeSessionResult,
  pressNumberSnakeSessionCell,
  restartNumberSnakeSession,
  selectNumberSnakeSessionNumber,
  undoNumberSnakeSession,
} from "@/games/number-snake/session/session";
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
export type NumberSnakeOperation = { id: number } & (
  | {
      type: "placed";
      /** この操作で引かれた線の数。 */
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

function extendTraceThrough(
  session: NumberSnakeSession,
  cellIndices: readonly number[],
  operatedAt: number,
): NumberSnakeSession {
  return cellIndices.reduce(
    (current, cellIndex) =>
      extendNumberSnakeSessionTrace(current, cellIndex, operatedAt),
    session,
  );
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

function selectProblem(
  difficulty: NumberSnakeDifficulty,
  avoidedProblemId: ProblemId | undefined,
): NumberSnakePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectNumberSnakeProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function useNumberSnakePlay(
  difficulty: NumberSnakeDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: NumberSnakePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): NumberSnakePlay {
  const [play, setPlay] = useState(() =>
    restorePlayState("number-snake", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    ),
  );
  useEffect(
    () => savePlayState("number-snake", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);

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
    ([startCellIndex, ...cellIndices]: readonly number[]) => {
      if (startCellIndex === undefined) {
        return;
      }
      const operatedAt = Date.now();
      operateBoard((session) =>
        extendTraceThrough(
          beginNumberSnakeSessionTrace(session, startCellIndex, operatedAt),
          cellIndices,
          operatedAt,
        ),
      );
    },
    [operateBoard],
  );

  const extendTrace = useCallback(
    (cellIndices: readonly number[]) => {
      const operatedAt = Date.now();
      operateBoard((session) =>
        extendTraceThrough(session, cellIndices, operatedAt),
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

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createNumberSnakeSession(current.session.problem, startedAt),
      ),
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
    const sessionResult = getNumberSnakeSessionResult(session);
    return sessionResult
      ? createNumberSnakeResult(sessionResult, workload)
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
    board: session.problem.board,
    numbers: session.puzzleState,
    selectedNumber: session.selectedNumber,
    correctionCount: session.judgments.correctionCount,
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
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
