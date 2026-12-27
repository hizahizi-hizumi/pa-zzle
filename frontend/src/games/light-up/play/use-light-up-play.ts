import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import type {
  LightUpProblemIdentity,
  LightUpSolveWorkload,
} from "@/games/light-up/problem/problem";
import type { LightUpPooledProblem } from "@/games/light-up/problem/problem-pool";
import { selectLightUpProblemForDifficulty } from "@/games/light-up/problem-selection";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import {
  calculateLightUpPlayScore,
  calculateLightUpSpeedScoreRule,
  type LightUpPlayScore,
} from "@/games/light-up/score";
import {
  canRestartLightUpSession,
  canUndoLightUpSession,
  createLightUpSession,
  cycleLightUpSessionCell,
  getLightUpSessionCellViews,
  getLightUpSessionRemovedBulbCount,
  getLightUpSessionResult,
  type LightUpCellView,
  type LightUpSession,
  type LightUpSessionResult,
  placeLightUpSessionCell,
  restartLightUpSession,
  takeLightUpSessionSnapshot,
  undoLightUpSession,
} from "@/games/light-up/session/session";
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

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type LightUpOperation = {
  id: number;
  type: "bulb-lit" | "mark-placed" | "emptied";
  cellIndex: number;
};

export type LightUpResult = LightUpSessionResult & {
  workload: LightUpSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: LightUpPlayScore;
};

export function createLightUpResult(
  sessionResult: LightUpSessionResult,
  workload: LightUpSolveWorkload,
): LightUpResult {
  const speedRule = calculateLightUpSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateLightUpPlayScore({ ...sessionResult, workload }),
  };
}

export type LightUpPlay = GamePlay<
  LightUpDifficulty,
  LightUpProblemIdentity,
  LightUpSession,
  LightUpResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    size: number;
    cells: LightUpCellView[];
    removedBulbCount: number;
    operation: LightUpOperation | null;
    cycleCell: (cellIndex: number, direction: LightUpCycleDirection) => void;
    placeCell: (cellIndex: number, placement: LightUpPlacement) => void;
  };

type LightUpPlayState = {
  problemIdentity: LightUpProblemIdentity;
  workload: LightUpSolveWorkload;
  session: LightUpSession;
  progress: GameProgress;
  operation: LightUpOperation | null;
};

const operationTypeByPlacement = {
  bulb: "bulb-lit",
  mark: "mark-placed",
} as const satisfies Record<
  Exclude<LightUpPlacement, null>,
  LightUpOperation["type"]
>;

export function getLightUpOperationType(
  placement: LightUpPlacement,
): LightUpOperation["type"] {
  return placement === null ? "emptied" : operationTypeByPlacement[placement];
}

function createPlayState(
  { problem, identity, workload }: LightUpPooledProblem,
  startedAt: number,
): LightUpPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createLightUpSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

function applyCellOperation(
  state: LightUpPlayState,
  cellIndex: number,
  operationId: number,
  operate: (session: LightUpSession) => LightUpSession,
): LightUpPlayState {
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
      type: getLightUpOperationType(placement),
      cellIndex,
    },
  };
}

function selectProblem(
  difficulty: LightUpDifficulty,
  avoidedProblemId: ProblemId | undefined,
): LightUpPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectLightUpProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function clearOperationIfChanged(
  current: LightUpPlayState,
  next: LightUpPlayState,
): LightUpPlayState {
  return next === current ? current : { ...next, operation: null };
}

export function useLightUpPlay(
  difficulty: LightUpDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: LightUpPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): LightUpPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "light-up",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      { createHistoryEntry: takeLightUpSessionSnapshot },
    ),
  );
  useEffect(
    () => savePlayState("light-up", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const cycleCell = useCallback(
    (cellIndex: number, direction: LightUpCycleDirection) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyCellOperation(current, cellIndex, operationId, (session) =>
          cycleLightUpSessionCell(session, cellIndex, direction, operatedAt),
        ),
      );
    },
    [],
  );

  const placeCell = useCallback(
    (cellIndex: number, placement: LightUpPlacement) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyCellOperation(current, cellIndex, operationId, (session) =>
          placeLightUpSessionCell(session, cellIndex, placement, operatedAt),
        ),
      );
    },
    [],
  );

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, undoLightUpSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, restartLightUpSession(current.session)),
      ),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createLightUpSession(current.session.problem, startedAt),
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

  const cells = useMemo(() => getLightUpSessionCellViews(session), [session]);

  const result = useMemo(() => {
    const sessionResult = getLightUpSessionResult(session);
    return sessionResult ? createLightUpResult(sessionResult, workload) : null;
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
    size: session.problem.board.size,
    cells,
    removedBulbCount: getLightUpSessionRemovedBulbCount(session),
    operation: play.operation,
    canUndo: canUndoLightUpSession(session),
    canRestart: canRestartLightUpSession(session),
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
