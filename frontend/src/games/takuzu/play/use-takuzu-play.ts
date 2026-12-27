import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import type { TakuzuDifficulty } from "@/games/takuzu/difficulty";
import type {
  TakuzuProblemIdentity,
  TakuzuSolveWorkload,
} from "@/games/takuzu/problem/problem";
import type { TakuzuPooledProblem } from "@/games/takuzu/problem/problem-pool";
import type { TakuzuCell, TakuzuTile } from "@/games/takuzu/puzzle/board";
import {
  isTakuzuGivenCell,
  type TakuzuCycleDirection,
} from "@/games/takuzu/puzzle/transitions";
import {
  calculateTakuzuPlayScore,
  calculateTakuzuSpeedScoreRule,
  type TakuzuPlayScore,
} from "@/games/takuzu/score";
import {
  canRestartTakuzuSession,
  canUndoTakuzuSession,
  createTakuzuSession,
  cycleTakuzuSessionCell,
  getTakuzuSessionCellViews,
  getTakuzuSessionCorrectionCount,
  getTakuzuSessionLineViolations,
  getTakuzuSessionResult,
  placeTakuzuSessionCell,
  restartTakuzuSession,
  type TakuzuCellView,
  type TakuzuLineViolationView,
  type TakuzuSession,
  type TakuzuSessionResult,
  takeTakuzuSessionSnapshot,
  undoTakuzuSession,
} from "@/games/takuzu/session/session";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type TakuzuOperation =
  | { id: number; type: "placed"; tile: TakuzuTile }
  | { id: number; type: "emptied" }
  | { id: number; type: "invalid"; cellIndex: number };

export type TakuzuResult = TakuzuSessionResult & {
  workload: TakuzuSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: TakuzuPlayScore;
};

export function createTakuzuResult(
  sessionResult: TakuzuSessionResult,
  workload: TakuzuSolveWorkload,
): TakuzuResult {
  const speedRule = calculateTakuzuSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateTakuzuPlayScore({ ...sessionResult, workload }),
  };
}

export type TakuzuPlay = GamePlay<
  TakuzuDifficulty,
  TakuzuProblemIdentity,
  TakuzuSession,
  TakuzuResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    size: number;
    cells: TakuzuCellView[];
    lineViolations: TakuzuLineViolationView[];
    correctionCount: number;
    undoCount: number;
    operation: TakuzuOperation | null;
    cycleCell: (cellIndex: number, direction: TakuzuCycleDirection) => void;
    placeCell: (cellIndex: number, cell: TakuzuCell) => void;
  };

type TakuzuPlayState = {
  problemIdentity: TakuzuProblemIdentity;
  workload: TakuzuSolveWorkload;
  session: TakuzuSession;
  progress: GameProgress;
  operation: TakuzuOperation | null;
};

function createPlayState(
  { problem, identity, workload }: TakuzuPooledProblem,
  startedAt: number,
): TakuzuPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createTakuzuSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

function applyCellOperation(
  state: TakuzuPlayState,
  cellIndex: number,
  operationId: number,
  operate: (session: TakuzuSession) => TakuzuSession,
): TakuzuPlayState {
  if (state.progress !== "playing") {
    return state;
  }
  if (isTakuzuGivenCell(state.session.problem.givens, cellIndex)) {
    return {
      ...state,
      operation: { id: operationId, type: "invalid", cellIndex },
    };
  }

  const next = applyPlaySession(state, operate(state.session));
  if (next === state) {
    return state;
  }
  const tile = next.session.puzzleState.cells[cellIndex] ?? null;
  return {
    ...next,
    operation:
      tile === null
        ? { id: operationId, type: "emptied" }
        : { id: operationId, type: "placed", tile },
  };
}

function clearOperationIfChanged(
  current: TakuzuPlayState,
  next: TakuzuPlayState,
): TakuzuPlayState {
  return next === current ? current : { ...next, operation: null };
}

const takuzuPlayDefinition = defineGamePlay({
  gameId: "takuzu",
  createState: createPlayState,
  createHistoryEntry: takeTakuzuSessionSnapshot,
  replay: createReplay<TakuzuPlayState>(createTakuzuSession, {
    operation: null,
  }),
  getSessionResult: getTakuzuSessionResult,
  createResult: (sessionResult, { workload }) =>
    createTakuzuResult(sessionResult, workload),
});

export function useTakuzuPlay(
  difficulty: TakuzuDifficulty,
  pooledProblem: TakuzuPooledProblem,
  problemId: ProblemId,
): TakuzuPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(takuzuPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(takuzuPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const cycleCell = useCallback(
    (cellIndex: number, direction: TakuzuCycleDirection) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyCellOperation(current, cellIndex, operationId, (session) =>
          cycleTakuzuSessionCell(session, cellIndex, direction, operatedAt),
        ),
      );
    },
    [],
  );

  const placeCell = useCallback((cellIndex: number, cell: TakuzuCell) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyCellOperation(current, cellIndex, operationId, (session) =>
        placeTakuzuSessionCell(session, cellIndex, cell, operatedAt),
      ),
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, undoTakuzuSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, restartTakuzuSession(current.session)),
      ),
    );
  }, []);

  const cells = useMemo(() => getTakuzuSessionCellViews(session), [session]);
  const lineViolations = useMemo(
    () => getTakuzuSessionLineViolations(session),
    [session],
  );

  return {
    ...gamePlay,
    size: session.puzzleState.size,
    cells,
    lineViolations,
    correctionCount: getTakuzuSessionCorrectionCount(session),
    undoCount: session.undoCount,
    operation: play.operation,
    canUndo: canUndoTakuzuSession(session),
    canRestart: canRestartTakuzuSession(session),
    cycleCell,
    placeCell,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
