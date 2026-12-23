import { useCallback, useEffect, useMemo, useState } from "react";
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
import {
  calculateNumberSnakePlayScore,
  calculateNumberSnakeSpeedScoreRule,
  type NumberSnakePlayScore,
} from "@/games/number-snake/score";
import {
  canRestartNumberSnakeSession,
  canUndoNumberSnakeSession,
  createNumberSnakeSession,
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
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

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
    withdrawalCount: number;
    pressCell: (cellIndex: number) => void;
    selectNumber: (number: number) => void;
  };

type NumberSnakePlayState = {
  problemIdentity: NumberSnakeProblemIdentity;
  workload: NumberSnakeSolveWorkload;
  session: NumberSnakeSession;
  progress: GameProgress;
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
  };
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

  const pressCell = useCallback((cellIndex: number) => {
    const operatedAt = Date.now();
    setPlay((current) =>
      applyPlaySession(
        current,
        pressNumberSnakeSessionCell(current.session, cellIndex, operatedAt),
      ),
    );
  }, []);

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
      applyPlaySession(current, undoNumberSnakeSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, restartNumberSnakeSession(current.session)),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) =>
      startPlaySession(
        current,
        createNumberSnakeSession(current.session.problem, startedAt),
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
    withdrawalCount: session.withdrawalCount,
    canUndo: canUndoNumberSnakeSession(session),
    canRestart: canRestartNumberSnakeSession(session),
    pressCell,
    selectNumber,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
