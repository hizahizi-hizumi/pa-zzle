import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import {
  type PipePuzzleOperation,
  pressPipePuzzleSessionCell,
} from "@/games/pipe-puzzle/play/operation";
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
} from "@/games/pipe-puzzle/session/session";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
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
    operation: PipePuzzleOperation | null;
    inputMode: PipePuzzleInputMode;
    changeInputMode: (inputMode: PipePuzzleInputMode) => void;
    /** 切り替えに従って、回すか、固定を付け外しする。 */
    pressCell: (cellIndex: number) => void;
    /** 切り替えによらず、固定を付け外しする。 */
    toggleLock: (cellIndex: number) => void;
  };

type PipePuzzlePlayState = {
  session: PipePuzzleSession;
  problemIdentity: PipePuzzleProblemIdentity;
  workload: PipePuzzleSolveWorkload;
  progress: GameProgress;
  operation: PipePuzzleOperation | null;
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
    operation: null,
    inputMode: "turn",
  };
}

const pipePuzzlePlayDefinition = defineGamePlay({
  gameId: "pipe-puzzle",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<PipePuzzlePlayState>(createPipePuzzleSession, {
    operation: null,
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
  const { session, inputMode, operation } = play;
  const nextOperationId = useRef(getNextOperationId(operation));

  const operateCell = useCallback(
    (cellIndex: number, requestedMode: PipePuzzleInputMode | null) => {
      const pressedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) => {
        const { session: nextSession, kind } = pressPipePuzzleSessionCell(
          current.session,
          {
            inputMode: requestedMode ?? current.inputMode,
            cellIndex,
            pressedAt,
          },
        );
        return kind === null
          ? current
          : {
              ...applyPlaySession(current, nextSession),
              operation: { id: operationId, kind, cellIndex },
            };
      });
    },
    [],
  );

  const pressCell = useCallback(
    (cellIndex: number) => operateCell(cellIndex, null),
    [operateCell],
  );

  const toggleLock = useCallback(
    (cellIndex: number) => operateCell(cellIndex, "lock"),
    [operateCell],
  );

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
      return next === current
        ? current
        : { ...next, operation: null, inputMode: "turn" };
    });
  }, []);

  return {
    ...gamePlay,
    board: session.problem.board,
    boardState: session.puzzleState,
    operation,
    inputMode,
    canRestart: canRestartPipePuzzleSession(session),
    changeInputMode,
    pressCell,
    toggleLock,
    restart,
  };
}

export const _private = { createPlayState };
