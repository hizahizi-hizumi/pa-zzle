import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import type { TentsDifficulty } from "@/games/tents/difficulty";
import type {
  TentsProblemIdentity,
  TentsSolveWorkload,
} from "@/games/tents/problem/problem";
import type { TentsPooledProblem } from "@/games/tents/problem/problem-pool";
import { selectTentsProblemForDifficulty } from "@/games/tents/problem-selection";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import {
  calculateTentsPlayScore,
  calculateTentsSpeedScoreRule,
  type TentsPlayScore,
} from "@/games/tents/score";
import {
  canRestartTentsSession,
  canUndoTentsSession,
  createTentsSession,
  cycleTentsSessionCell,
  getTentsSessionBoardView,
  getTentsSessionRemovedTentCount,
  getTentsSessionResult,
  placeTentsSessionCell,
  restartTentsSession,
  type TentsBoardView,
  type TentsSession,
  type TentsSessionResult,
  undoTentsSession,
} from "@/games/tents/session/session";

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type TentsOperation = {
  id: number;
  type: "tent-pitched" | "grass-grown" | "emptied";
  cellIndex: number;
};

export type TentsResult = TentsSessionResult & {
  workload: TentsSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: TentsPlayScore;
};

export function createTentsResult(
  sessionResult: TentsSessionResult,
  workload: TentsSolveWorkload,
): TentsResult {
  const speedRule = calculateTentsSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateTentsPlayScore({ ...sessionResult, workload }),
  };
}

export type TentsPlay = GamePlay<
  TentsDifficulty,
  TentsProblemIdentity,
  TentsSession,
  TentsResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: TentsBoardView;
    removedTentCount: number;
    operation: TentsOperation | null;
    cycleCell: (cellIndex: number, direction: TentsCycleDirection) => void;
    placeCell: (cellIndex: number, placement: TentsPlacement) => void;
  };

type TentsPlayState = {
  problemIdentity: TentsProblemIdentity;
  workload: TentsSolveWorkload;
  session: TentsSession;
  progress: GameProgress;
  operation: TentsOperation | null;
};

const operationTypeByPlacement = {
  tent: "tent-pitched",
  grass: "grass-grown",
} as const satisfies Record<
  Exclude<TentsPlacement, null>,
  TentsOperation["type"]
>;

export function getTentsOperationType(
  placement: TentsPlacement,
): TentsOperation["type"] {
  return placement === null ? "emptied" : operationTypeByPlacement[placement];
}

function createPlayState(
  { problem, identity, workload }: TentsPooledProblem,
  startedAt: number,
): TentsPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createTentsSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

function applyCellOperation(
  state: TentsPlayState,
  cellIndex: number,
  operationId: number,
  operate: (session: TentsSession) => TentsSession,
): TentsPlayState {
  if (state.progress !== "playing") {
    return state;
  }

  const next = applyPlaySession(state, operate(state.session));
  if (next === state) {
    return state;
  }
  const placement = next.session.puzzleState[cellIndex] ?? null;
  return {
    ...next,
    operation: {
      id: operationId,
      type: getTentsOperationType(placement),
      cellIndex,
    },
  };
}

function selectProblem(
  difficulty: TentsDifficulty,
  avoidedProblemId: ProblemId | undefined,
): TentsPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectTentsProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function clearOperationIfChanged(
  current: TentsPlayState,
  next: TentsPlayState,
): TentsPlayState {
  return next === current ? current : { ...next, operation: null };
}

export function useTentsPlay(
  difficulty: TentsDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: TentsPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): TentsPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState("tents", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    ),
  );
  useEffect(
    () => savePlayState("tents", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const cycleCell = useCallback(
    (cellIndex: number, direction: TentsCycleDirection) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyCellOperation(current, cellIndex, operationId, (session) =>
          cycleTentsSessionCell(session, cellIndex, direction, operatedAt),
        ),
      );
    },
    [],
  );

  const placeCell = useCallback(
    (cellIndex: number, placement: TentsPlacement) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyCellOperation(current, cellIndex, operationId, (session) =>
          placeTentsSessionCell(session, cellIndex, placement, operatedAt),
        ),
      );
    },
    [],
  );

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, undoTentsSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, restartTentsSession(current.session)),
      ),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createTentsSession(current.session.problem, startedAt),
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

  const board = useMemo(() => getTentsSessionBoardView(session), [session]);

  const result = useMemo(() => {
    const sessionResult = getTentsSessionResult(session);
    return sessionResult ? createTentsResult(sessionResult, workload) : null;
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
    removedTentCount: getTentsSessionRemovedTentCount(session),
    operation: play.operation,
    canUndo: canUndoTentsSession(session),
    canRestart: canRestartTentsSession(session),
    cycleCell,
    placeCell,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
