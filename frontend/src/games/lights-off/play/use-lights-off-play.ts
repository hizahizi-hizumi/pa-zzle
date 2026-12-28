import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import type { LightsOffProblemIdentity } from "@/games/lights-off/problem/problem";
import type { LightsOffPooledProblem } from "@/games/lights-off/problem/problem-pool";
import type {
  LightsOffBoard,
  LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import {
  calculateLightsOffPlayScore,
  calculateLightsOffSpeedScoreRule,
  countLightsOffExtraMarks,
  getLightsOffScoredWorkload,
  type LightsOffPlayScore,
  type LightsOffScoredWorkload,
} from "@/games/lights-off/score";
import {
  canRestartLightsOffSession,
  countLightsOffSessionMarkedCells,
  createLightsOffSession,
  getLightsOffSessionLights,
  getLightsOffSessionResult,
  type LightsOffSession,
  type LightsOffSessionResult,
  pressLightsOffSessionCell,
  restartLightsOffSession,
} from "@/games/lights-off/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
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

export type LightsOffOperation = {
  id: number;
  cellIndex: number;
  /** 押して印が付いたか。`false` なら消えた。 */
  marked: boolean;
};

export type LightsOffResult = LightsOffSessionResult & {
  workload: LightsOffScoredWorkload;
  extraMarkCount: number;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: LightsOffPlayScore;
};

export function createLightsOffResult(
  sessionResult: LightsOffSessionResult,
  workload: LightsOffScoredWorkload,
): LightsOffResult {
  const speedRule = calculateLightsOffSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    extraMarkCount: countLightsOffExtraMarks({
      markedCellCount: sessionResult.markedCellCount,
      workload,
    }),
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateLightsOffPlayScore({ ...sessionResult, workload }),
  };
}

export type LightsOffPlay = GamePlay<
  LightsOffDifficulty,
  LightsOffProblemIdentity,
  LightsOffSession,
  LightsOffResult
> &
  RestartableGamePlay & {
    board: LightsOffBoard;
    lights: LightsOffCellFlags;
    presses: LightsOffCellFlags;
    markedCellCount: number;
    minimumPressCount: number;
    operation: LightsOffOperation | null;
    pressCell: (cellIndex: number) => void;
  };

type LightsOffPlayState = {
  session: LightsOffSession;
  problemIdentity: LightsOffProblemIdentity;
  workload: LightsOffScoredWorkload;
  progress: GameProgress;
  operation: LightsOffOperation | null;
};

function createPlayState(
  { problem, identity, minimumPressCount, workload }: LightsOffPooledProblem,
  startedAt: number,
): LightsOffPlayState {
  return {
    session: createLightsOffSession(problem, startedAt),
    problemIdentity: identity,
    workload: getLightsOffScoredWorkload(minimumPressCount, workload),
    progress: "playing",
    operation: null,
  };
}

const lightsOffPlayDefinition = defineGamePlay({
  gameId: "lights-off",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<LightsOffPlayState>(createLightsOffSession, {
    operation: null,
  }),
  getSessionResult: getLightsOffSessionResult,
  createResult: (sessionResult, { workload }) =>
    createLightsOffResult(sessionResult, workload),
});

export function useLightsOffPlay(
  difficulty: LightsOffDifficulty,
  pooledProblem: LightsOffPooledProblem,
  problemId: ProblemId,
): LightsOffPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(lightsOffPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(lightsOffPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, workload, operation } = play;
  const nextOperationId = useRef(getNextOperationId(operation));

  const pressCell = useCallback((cellIndex: number) => {
    const pressedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => {
      const nextSession = pressLightsOffSessionCell(
        current.session,
        cellIndex,
        pressedAt,
      );
      return nextSession === current.session
        ? current
        : {
            ...applyPlaySession(current, nextSession),
            operation: {
              id: operationId,
              cellIndex,
              marked: nextSession.puzzleState[cellIndex] === true,
            },
          };
    });
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartLightsOffSession(current.session),
      );
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  const completeClearAnimation = useCallback(() => {
    setPlay((current) => {
      const next = completePlayClearAnimation(current);
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  return {
    ...gamePlay,
    board: session.problem.board,
    lights: getLightsOffSessionLights(session),
    presses: session.puzzleState,
    markedCellCount: countLightsOffSessionMarkedCells(session),
    minimumPressCount: workload.minimumPressCount,
    operation,
    canRestart: canRestartLightsOffSession(session),
    pressCell,
    restart,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
