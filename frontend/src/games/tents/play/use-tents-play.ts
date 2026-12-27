import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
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
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import type {
  TentsProblemIdentity,
  TentsSolveWorkload,
} from "@/games/tents/problem/problem";
import type { TentsPooledProblem } from "@/games/tents/problem/problem-pool";
import { selectTentsProblemForDifficulty } from "@/games/tents/problem-selection";
import type {
  TentsPlacement,
  TentsPlacements,
} from "@/games/tents/puzzle/board";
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
  sweepTentsSessionGrass,
  type TentsBoardView,
  type TentsSession,
  type TentsSessionResult,
  takeTentsSessionSnapshot,
  undoTentsSession,
} from "@/games/tents/session/session";

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type TentsOperation = {
  id: number;
  type: "tent-pitched" | "grass-grown" | "emptied";
  /** なぞりでは、1回の知らせで2つ以上のマスが変わることがある。 */
  cellIndices: readonly number[];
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
    /** なぞりの間、始めのマスから今の指の位置までのマスを渡し直す。 */
    sweepGrass: (sweptCellIndices: readonly number[]) => void;
    endSweep: () => void;
    cancelSweep: () => void;
  };

type TentsPlayState = {
  problemIdentity: TentsProblemIdentity;
  workload: TentsSolveWorkload;
  session: TentsSession;
  progress: GameProgress;
  operation: TentsOperation | null;
  /** なぞっている間の、なぞり始める前の状態。指を戻すと印も戻るよう、いつもここから付け直す。 */
  sweepBase: TentsSession | null;
};

/** 1回の操作の前後の置き方の違いから、起きたことを知らせる。 */
export function createTentsOperation(
  id: number,
  before: TentsPlacements,
  after: TentsPlacements,
): TentsOperation {
  const changedCellIndices = after.flatMap((placement, cellIndex) =>
    placement === before[cellIndex] ? [] : [cellIndex],
  );
  function listChangedTo(placement: TentsPlacement) {
    return changedCellIndices.filter(
      (cellIndex) => after[cellIndex] === placement,
    );
  }
  const pitched = listChangedTo("tent");
  if (pitched.length > 0) {
    return { id, type: "tent-pitched", cellIndices: pitched };
  }
  const grown = listChangedTo("grass");
  return grown.length > 0
    ? { id, type: "grass-grown", cellIndices: grown }
    : { id, type: "emptied", cellIndices: changedCellIndices };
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
    sweepBase: null,
  };
}

function applyBoardOperation(
  state: TentsPlayState,
  operationId: number,
  operate: (session: TentsSession) => TentsSession,
): TentsPlayState {
  if (state.progress !== "playing") {
    return state;
  }

  const next = applyPlaySession(state, operate(state.session));
  return next === state
    ? state
    : {
        ...next,
        operation: createTentsOperation(
          operationId,
          state.session.puzzleState,
          next.session.puzzleState,
        ),
        sweepBase: null,
      };
}

function applySweep(
  state: TentsPlayState,
  sweptCellIndices: readonly number[],
  operationId: number,
): TentsPlayState {
  const sweepBase = state.sweepBase ?? state.session;
  const next = applyBoardOperation(state, operationId, (session) => {
    const swept = sweepTentsSessionGrass(sweepBase, sweptCellIndices);
    const unchanged = swept.puzzleState.every(
      (placement, cellIndex) => placement === session.puzzleState[cellIndex],
    );
    return unchanged ? session : swept;
  });
  return next === state ? state : { ...next, sweepBase };
}

function endSweepState(state: TentsPlayState): TentsPlayState {
  return state.sweepBase === null ? state : { ...state, sweepBase: null };
}

function cancelSweepState(state: TentsPlayState): TentsPlayState {
  return state.sweepBase === null
    ? state
    : {
        ...state,
        session: state.sweepBase,
        operation: null,
        sweepBase: null,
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
  return next === current
    ? current
    : { ...next, operation: null, sweepBase: null };
}

export function useTentsPlay(
  difficulty: TentsDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: TentsPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): TentsPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "tents",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      { createHistoryEntry: takeTentsSessionSnapshot },
    ),
  );
  useEffect(
    () =>
      // なぞりの途中で開き直したら、その後のなぞりが前の張らない印を消さないよう、付いた所までで終わったことにする。
      savePlayState("tents", playProblemId, { ...play, sweepBase: null }),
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
        applyBoardOperation(current, operationId, (session) =>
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
        applyBoardOperation(current, operationId, (session) =>
          placeTentsSessionCell(session, cellIndex, placement, operatedAt),
        ),
      );
    },
    [],
  );

  const sweepGrass = useCallback((sweptCellIndices: readonly number[]) => {
    const operationId = nextOperationId.current++;
    setPlay((current) => applySweep(current, sweptCellIndices, operationId));
  }, []);

  const endSweep = useCallback(() => setPlay(endSweepState), []);

  const cancelSweep = useCallback(() => setPlay(cancelSweepState), []);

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
      sweepBase: null,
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
    sweepGrass,
    endSweep,
    cancelSweep,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
