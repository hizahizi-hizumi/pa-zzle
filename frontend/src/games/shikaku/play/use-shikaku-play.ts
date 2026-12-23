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
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import type {
  ShikakuProblemIdentity,
  ShikakuSolveWorkload,
} from "@/games/shikaku/problem/problem";
import type { ShikakuPooledProblem } from "@/games/shikaku/problem/problem-pool";
import { selectShikakuProblemForDifficulty } from "@/games/shikaku/problem-selection";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import { findRemovedShikakuRectangle } from "@/games/shikaku/puzzle/transitions";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import {
  calculateShikakuPlayScore,
  calculateShikakuSpeedScoreRule,
  type ShikakuPlayScore,
} from "@/games/shikaku/score";
import {
  canRestartShikakuSession,
  canUndoShikakuSession,
  createShikakuSession,
  drawShikakuSessionRectangle,
  getShikakuSessionResult,
  removeShikakuSessionRectangle,
  restartShikakuSession,
  type ShikakuSession,
  type ShikakuSessionResult,
  undoShikakuSession,
} from "@/games/shikaku/session/session";

/**
 * 効果音と読み上げを操作ごとに流すため、`id` は操作ごとに増やす。
 * `rectangle` は、引いた四角か消した四角。盤面をまとめて変える操作では `null`。
 */
export type ShikakuOperation = {
  id: number;
  type: "drawn" | "removed" | "undone" | "restarted";
  rectangle: ShikakuDrawnRectangle | null;
};

export type ShikakuResult = ShikakuSessionResult & {
  workload: ShikakuSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: ShikakuPlayScore;
};

export function createShikakuResult(
  sessionResult: ShikakuSessionResult,
  workload: ShikakuSolveWorkload,
): ShikakuResult {
  const speedRule = calculateShikakuSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateShikakuPlayScore({ ...sessionResult, workload }),
  };
}

export type ShikakuPlay = GamePlay<
  ShikakuDifficulty,
  ShikakuProblemIdentity,
  ShikakuSession,
  ShikakuResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    rectangles: readonly ShikakuDrawnRectangle[];
    operation: ShikakuOperation | null;
    drawRectangle: (rectangle: ShikakuRectangle) => void;
    removeRectangle: (cellIndex: number) => void;
  };

type ShikakuPlayState = {
  problemIdentity: ShikakuProblemIdentity;
  workload: ShikakuSolveWorkload;
  session: ShikakuSession;
  progress: GameProgress;
  operation: ShikakuOperation | null;
};

function createPlayState(
  { problem, identity, workload }: ShikakuPooledProblem,
  startedAt: number,
): ShikakuPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createShikakuSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

function findOperatedRectangle(
  type: ShikakuOperation["type"],
  before: ShikakuSession,
  after: ShikakuSession,
): ShikakuDrawnRectangle | null {
  switch (type) {
    case "drawn":
      return after.puzzleState.at(-1) ?? null;
    case "removed":
      return findRemovedShikakuRectangle(before.puzzleState, after.puzzleState);
    case "undone":
    case "restarted":
      return null;
  }
}

function applyOperation(
  state: ShikakuPlayState,
  id: number,
  type: ShikakuOperation["type"],
  operate: (session: ShikakuSession) => ShikakuSession,
): ShikakuPlayState {
  const next = applyPlaySession(state, operate(state.session));
  return next === state
    ? state
    : {
        ...next,
        operation: {
          id,
          type,
          rectangle: findOperatedRectangle(type, state.session, next.session),
        },
      };
}

function selectProblem(
  difficulty: ShikakuDifficulty,
  avoidedProblemId: ProblemId | undefined,
): ShikakuPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectShikakuProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function useShikakuPlay(
  difficulty: ShikakuDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: ShikakuPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): ShikakuPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState("shikaku", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    ),
  );
  useEffect(
    () => savePlayState("shikaku", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const drawRectangle = useCallback((rectangle: ShikakuRectangle) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(current, operationId, "drawn", (session) =>
        drawShikakuSessionRectangle(session, rectangle, operatedAt),
      ),
    );
  }, []);

  const removeRectangle = useCallback((cellIndex: number) => {
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(current, operationId, "removed", (session) =>
        removeShikakuSessionRectangle(session, cellIndex),
      ),
    );
  }, []);

  const undo = useCallback(() => {
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(current, operationId, "undone", undoShikakuSession),
    );
  }, []);

  const restart = useCallback(() => {
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(current, operationId, "restarted", restartShikakuSession),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createShikakuSession(current.session.problem, startedAt),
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
    const sessionResult = getShikakuSessionResult(session);
    return sessionResult ? createShikakuResult(sessionResult, workload) : null;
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
    rectangles: session.puzzleState,
    operation: play.operation,
    canUndo: canUndoShikakuSession(session),
    canRestart: canRestartShikakuSession(session),
    drawRectangle,
    removeRectangle,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
