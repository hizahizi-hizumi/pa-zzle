import { useCallback, useEffect, useMemo, useState } from "react";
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
import {
  calculateShikakuPlayScore,
  calculateShikakuSpeedScoreRule,
  type ShikakuPlayScore,
} from "@/games/shikaku/score";
import {
  canRestartShikakuSession,
  canUndoShikakuSession,
  createShikakuRectangleViews,
  createShikakuSession,
  drawShikakuSessionRectangle,
  getShikakuSessionResult,
  removeShikakuSessionRectangle,
  restartShikakuSession,
  type ShikakuRectangleView,
  type ShikakuSession,
  type ShikakuSessionResult,
  undoShikakuSession,
} from "@/games/shikaku/session/session";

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
    rectangles: ShikakuRectangleView[];
    drawRectangle: (rectangle: ShikakuRectangle) => void;
    removeRectangle: (cellIndex: number) => void;
  };

type ShikakuPlayState = {
  problemIdentity: ShikakuProblemIdentity;
  workload: ShikakuSolveWorkload;
  session: ShikakuSession;
  progress: GameProgress;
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

  const drawRectangle = useCallback((rectangle: ShikakuRectangle) => {
    const operatedAt = Date.now();
    setPlay((current) =>
      applyPlaySession(
        current,
        drawShikakuSessionRectangle(current.session, rectangle, operatedAt),
      ),
    );
  }, []);

  const removeRectangle = useCallback((cellIndex: number) => {
    setPlay((current) =>
      applyPlaySession(
        current,
        removeShikakuSessionRectangle(current.session, cellIndex),
      ),
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, undoShikakuSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, restartShikakuSession(current.session)),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) =>
      startPlaySession(
        current,
        createShikakuSession(current.session.problem, startedAt),
      ),
    );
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

  const rectangles = useMemo(
    () =>
      createShikakuRectangleViews(session.problem.board, session.puzzleState),
    [session.problem.board, session.puzzleState],
  );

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
    rectangles,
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
