import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useState } from "react";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import type {
  PipePuzzleProblemIdentity,
  PipePuzzleSolveWorkload,
} from "@/games/pipe-puzzle/problem/problem";
import type { PipePuzzlePooledProblem } from "@/games/pipe-puzzle/problem/problem-pool";
import type {
  PipePuzzleBoard,
  PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import {
  calculatePipePuzzlePlayScore,
  calculatePipePuzzleSpeedScoreRule,
  type PipePuzzlePlayScore,
} from "@/games/pipe-puzzle/score";
import {
  canRestartPipePuzzleSession,
  createPipePuzzleSession,
  getPipePuzzleSessionResult,
  type PipePuzzleSession,
  type PipePuzzleSessionResult,
  restartPipePuzzleSession,
  togglePipePuzzleSessionLock,
  turnPipePuzzleSessionPipe,
} from "@/games/pipe-puzzle/session/session";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
} from "@/games/play";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type PipePuzzleResult = PipePuzzleSessionResult & {
  workload: PipePuzzleSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: PipePuzzlePlayScore;
};

export function createPipePuzzleResult(
  sessionResult: PipePuzzleSessionResult,
  workload: PipePuzzleSolveWorkload,
): PipePuzzleResult {
  const { elapsedMs } = sessionResult;
  const speedRule = calculatePipePuzzleSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(elapsedMs, speedRule),
    score: calculatePipePuzzlePlayScore({ elapsedMs, workload }),
  };
}

export type PipePuzzlePlay = GamePlay<
  PipePuzzleDifficulty,
  PipePuzzleProblemIdentity,
  PipePuzzleSession,
  PipePuzzleResult
> &
  RestartableGamePlay & {
    board: PipePuzzleBoard;
    boardState: PipePuzzleBoardState;
    inputMode: PipePuzzleInputMode;
    changeInputMode: (inputMode: PipePuzzleInputMode) => void;
    pressCell: (cellIndex: number) => void;
  };

type PipePuzzlePlayState = {
  session: PipePuzzleSession;
  problemIdentity: PipePuzzleProblemIdentity;
  workload: PipePuzzleSolveWorkload;
  progress: GameProgress;
  inputMode: PipePuzzleInputMode;
};

function createPlayState(
  { problem, identity, workload }: PipePuzzlePooledProblem,
  startedAt: number,
): PipePuzzlePlayState {
  return {
    session: createPipePuzzleSession(problem, startedAt),
    problemIdentity: identity,
    workload,
    progress: "playing",
    inputMode: "turn",
  };
}

const pipePuzzlePlayDefinition = defineGamePlay({
  gameId: "pipe-puzzle",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<PipePuzzlePlayState>(createPipePuzzleSession, {
    inputMode: "turn",
  }),
  getSessionResult: getPipePuzzleSessionResult,
  createResult: (sessionResult, { workload }) =>
    createPipePuzzleResult(sessionResult, workload),
});

export function usePipePuzzlePlay(
  difficulty: PipePuzzleDifficulty,
  pooledProblem: PipePuzzlePooledProblem,
  problemId: ProblemId,
): PipePuzzlePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(pipePuzzlePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(pipePuzzlePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, inputMode } = play;

  const pressCell = useCallback((cellIndex: number) => {
    const pressedAt = Date.now();
    setPlay((current) =>
      applyPlaySession(
        current,
        current.inputMode === "lock"
          ? togglePipePuzzleSessionLock(current.session, cellIndex)
          : turnPipePuzzleSessionPipe(current.session, cellIndex, pressedAt),
      ),
    );
  }, []);

  const changeInputMode = useCallback((nextMode: PipePuzzleInputMode) => {
    setPlay((current) =>
      current.progress === "playing"
        ? { ...current, inputMode: nextMode }
        : current,
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartPipePuzzleSession(current.session),
      );
      return next === current ? current : { ...next, inputMode: "turn" };
    });
  }, []);

  return {
    ...gamePlay,
    board: session.problem.board,
    boardState: session.puzzleState,
    inputMode,
    canRestart: canRestartPipePuzzleSession(session),
    changeInputMode,
    pressCell,
    restart,
  };
}

export const _private = { createPlayState };
