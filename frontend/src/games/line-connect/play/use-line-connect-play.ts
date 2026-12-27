import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BoardTraceStep } from "@/games/board-finger-trace";
import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import type {
  LineConnectProblemIdentity,
  LineConnectSolveWorkload,
} from "@/games/line-connect/problem/problem";
import type { LineConnectPooledProblem } from "@/games/line-connect/problem/problem-pool";
import { selectLineConnectProblemForDifficulty } from "@/games/line-connect/problem-selection";
import type {
  LineConnectBoard,
  LineConnectDirection,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import {
  findLineConnectDrawingNotice,
  type LineConnectNotice,
} from "@/games/line-connect/puzzle/drawing-notice";
import {
  calculateLineConnectPlayScore,
  calculateLineConnectSpeedScoreRule,
  type LineConnectPlayScore,
} from "@/games/line-connect/score";
import {
  beginLineConnectSessionStroke,
  cancelLineConnectSessionStroke,
  canRestartLineConnectSession,
  canUndoLineConnectSession,
  createLineConnectSession,
  endLineConnectSessionStroke,
  getLineConnectSessionResult,
  type LineConnectSession,
  type LineConnectSessionChange,
  type LineConnectSessionResult,
  moveLineConnectSessionSelection,
  releaseLineConnectSessionSelection,
  restartLineConnectSession,
  traceLineConnectSessionStroke,
  undoLineConnectSession,
} from "@/games/line-connect/session/session";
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
  type PlayStateCodec,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type LineConnectResult = LineConnectSessionResult & {
  workload: LineConnectSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: LineConnectPlayScore;
};

export type LineConnectPlayNotice = { id: number } & (
  | LineConnectNotice
  | { change: "undone" }
);

export type LineConnectPlay = GamePlay<
  LineConnectDifficulty,
  LineConnectProblemIdentity,
  LineConnectSession,
  LineConnectResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: LineConnectBoard;
    drawing: LineConnectDrawing;
    notice: LineConnectPlayNotice | null;
    rerouteCount: number;
    beginStroke: (cell: number) => void;
    traceStroke: (steps: readonly BoardTraceStep[]) => void;
    endStroke: () => void;
    cancelStroke: () => void;
    moveSelection: (direction: LineConnectDirection) => void;
    releaseSelection: () => void;
  };

type LineConnectPlayState = {
  problemIdentity: LineConnectProblemIdentity;
  workload: LineConnectSolveWorkload;
  session: LineConnectSession;
  progress: GameProgress;
  notice: LineConnectPlayNotice | null;
};

function isSavedPaths(value: unknown): value is unknown[][] {
  return Array.isArray(value) && value.every((path) => Array.isArray(path));
}

function isSavedLines(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.every((line) => isSavedPaths(line) && line.length === 2)
  );
}

// なぞっている途中で画面を閉じると指は戻ってこないので、なぞる前の盤面を残す。
const playStateCodec: PlayStateCodec<LineConnectPlayState> = {
  serialize(state) {
    return { ...state, session: cancelLineConnectSessionStroke(state.session) };
  },
  deserialize(value) {
    const state = value as LineConnectPlayState;
    const { lines, bastings } = state.session.puzzleState;
    return isSavedLines(lines) && isSavedPaths(bastings) ? state : null;
  },
};

function createPlayState(
  { problem, identity, workload }: LineConnectPooledProblem,
  startedAt: number,
): LineConnectPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createLineConnectSession(problem, startedAt),
    progress: "playing",
    notice: null,
  };
}

export function createLineConnectResult(
  sessionResult: LineConnectSessionResult,
  workload: LineConnectSolveWorkload,
): LineConnectResult {
  const speedRule = calculateLineConnectSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateLineConnectPlayScore({
      elapsedMs: sessionResult.elapsedMs,
      rerouteCount: sessionResult.rerouteCount,
      workload,
    }),
  };
}

function applySessionChange(
  current: LineConnectPlayState,
  { session, blockedStep }: LineConnectSessionChange,
  operationId: number,
): LineConnectPlayState {
  const notice = findLineConnectDrawingNotice(
    session.problem.board,
    current.session.puzzleState,
    { drawing: session.puzzleState, blockedStep },
  );
  const applied = applyPlaySession(current, session);
  return notice === null
    ? applied
    : { ...applied, notice: { id: operationId, ...notice } };
}

function selectProblem(
  difficulty: LineConnectDifficulty,
  avoidedProblemId: ProblemId | undefined,
): LineConnectPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectLineConnectProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function useLineConnectPlay(
  difficulty: LineConnectDifficulty,
  initialProblem?: LineConnectPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): LineConnectPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "line-connect",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      {
        codec: playStateCodec,
        createHistoryEntry: ({ puzzleState: { lines, bastings } }) => ({
          lines,
          bastings,
        }),
      },
    ),
  );
  useEffect(
    () => savePlayState("line-connect", playProblemId, play, playStateCodec),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload, notice } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const { problem, puzzleState } = session;

  // 同じ拒否や同じ変化が続いても、別の操作として知らせる。
  const nextOperationId = useRef(getNextOperationId(play.notice));

  const operate = useCallback(
    (
      change: (
        session: LineConnectSession,
        operatedAt: number,
      ) => LineConnectSessionChange,
    ) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applySessionChange(
          current,
          change(current.session, operatedAt),
          operationId,
        ),
      );
    },
    [],
  );

  const beginStroke = useCallback((cell: number) => {
    setPlay((current) =>
      applyPlaySession(
        current,
        beginLineConnectSessionStroke(current.session, cell),
      ),
    );
  }, []);

  const traceStroke = useCallback(
    (steps: readonly BoardTraceStep[]) => {
      operate((current, operatedAt) =>
        traceLineConnectSessionStroke(current, steps, operatedAt),
      );
    },
    [operate],
  );

  const endStroke = useCallback(() => {
    operate(endLineConnectSessionStroke);
  }, [operate]);

  const cancelStroke = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(
        current,
        cancelLineConnectSessionStroke(current.session),
      ),
    );
  }, []);

  const moveSelection = useCallback(
    (direction: LineConnectDirection) => {
      operate((current, operatedAt) =>
        moveLineConnectSessionSelection(current, direction, operatedAt),
      );
    },
    [operate],
  );

  const releaseSelection = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(
        current,
        releaseLineConnectSessionSelection(current.session),
      ),
    );
  }, []);

  const undo = useCallback(() => {
    const operationId = nextOperationId.current++;
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        undoLineConnectSession(current.session),
      );
      return next === current
        ? current
        : { ...next, notice: { id: operationId, change: "undone" } };
    });
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartLineConnectSession(current.session),
      );
      return next === current ? current : { ...next, notice: null };
    });
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createLineConnectSession(current.session.problem, startedAt),
      ),
      notice: null,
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
    const sessionResult = getLineConnectSessionResult(session);
    return sessionResult
      ? createLineConnectResult(sessionResult, workload)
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
    board: problem.board,
    drawing: puzzleState,
    notice,
    rerouteCount: session.rerouteCount,
    canUndo: canUndoLineConnectSession(session),
    canRestart: canRestartLineConnectSession(session),
    beginStroke,
    traceStroke,
    endStroke,
    cancelStroke,
    moveSelection,
    releaseSelection,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
