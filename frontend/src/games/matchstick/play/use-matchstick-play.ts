import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import type {
  MatchstickProblem,
  MatchstickProblemIdentity,
  MatchstickSolveWorkload,
} from "@/games/matchstick/problem/problem";
import type { MatchstickPooledProblem } from "@/games/matchstick/problem/problem-pool";
import {
  hasMatchstickAt,
  type MatchstickBoard,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import { canLiftMatchstick } from "@/games/matchstick/puzzle/moves";
import {
  calculateMatchstickPlayScore,
  calculateMatchstickSpeedScoreRule,
  type MatchstickPlayScore,
} from "@/games/matchstick/score";
import {
  canRestartMatchstickSession,
  createMatchstickSession,
  getMatchstickSessionResult,
  type MatchstickSession,
  type MatchstickSessionResult,
  moveMatchstickInSession,
  restartMatchstickSession,
} from "@/games/matchstick/session/session";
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

/** 棒を、持ち上げる前と違う場所に置いた操作。 */
export type MatchstickOperation = {
  id: number;
  stick: MatchstickPlace;
  destination: MatchstickPlace;
};

/** 決められた本数を動かし終えた後に、まだ動かしていない棒を持とうとした操作。 */
export type MatchstickRefusal = {
  id: number;
  stick: MatchstickPlace;
};

export type MatchstickResult = MatchstickSessionResult & {
  workload: MatchstickSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: MatchstickPlayScore;
};

export function createMatchstickResult(
  sessionResult: MatchstickSessionResult,
  workload: MatchstickSolveWorkload,
): MatchstickResult {
  const speedRule = calculateMatchstickSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateMatchstickPlayScore({ ...sessionResult, workload }),
  };
}

export type MatchstickPlay = GamePlay<
  MatchstickDifficulty,
  MatchstickProblemIdentity,
  MatchstickSession,
  MatchstickResult
> &
  RestartableGamePlay & {
    problem: MatchstickProblem;
    board: MatchstickBoard;
    liftedStick: MatchstickPlace | null;
    operation: MatchstickOperation | null;
    refusal: MatchstickRefusal | null;
    liftStick: (stick: MatchstickPlace) => void;
    releaseStick: () => void;
    moveStick: (stick: MatchstickPlace, destination: MatchstickPlace) => void;
  };

type MatchstickPlayState = {
  session: MatchstickSession;
  problemIdentity: MatchstickProblemIdentity;
  workload: MatchstickSolveWorkload;
  progress: GameProgress;
  liftedStick: MatchstickPlace | null;
  operation: MatchstickOperation | null;
  refusal: MatchstickRefusal | null;
};

function createPlayState(
  { problem, identity, workload }: MatchstickPooledProblem,
  startedAt: number,
): MatchstickPlayState {
  return {
    session: createMatchstickSession(problem, startedAt),
    problemIdentity: identity,
    workload,
    progress: "playing",
    liftedStick: null,
    operation: null,
    refusal: null,
  };
}

const matchstickPlayDefinition = defineGamePlay({
  gameId: "matchstick",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<MatchstickPlayState>(createMatchstickSession, {
    liftedStick: null,
    operation: null,
    refusal: null,
  }),
  getSessionResult: getMatchstickSessionResult,
  createResult: (sessionResult, { workload }) =>
    createMatchstickResult(sessionResult, workload),
});

function releaseLiftedStick(state: MatchstickPlayState): MatchstickPlayState {
  return state.liftedStick === null ? state : { ...state, liftedStick: null };
}

export function useMatchstickPlay(
  difficulty: MatchstickDifficulty,
  pooledProblem: MatchstickPooledProblem,
  problemId: ProblemId,
): MatchstickPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(matchstickPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(matchstickPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, liftedStick, operation, refusal } = play;
  const nextOperationId = useRef(getNextOperationId(operation, refusal));

  const liftStick = useCallback((stick: MatchstickPlace) => {
    const refusalId = nextOperationId.current++;
    setPlay((current) => {
      const { status, problem, puzzleState } = current.session;
      if (status !== "playing") {
        return current;
      }
      if (canLiftMatchstick(problem, puzzleState, stick)) {
        return { ...current, liftedStick: stick };
      }
      return hasMatchstickAt(puzzleState, stick)
        ? { ...current, refusal: { id: refusalId, stick } }
        : current;
    });
  }, []);

  const releaseStick = useCallback(() => setPlay(releaseLiftedStick), []);

  const moveStick = useCallback(
    (stick: MatchstickPlace, destination: MatchstickPlace) => {
      const placedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) => {
        const released = releaseLiftedStick(current);
        const nextSession = moveMatchstickInSession(
          released.session,
          stick,
          destination,
          placedAt,
        );
        return nextSession === released.session
          ? released
          : {
              ...applyPlaySession(released, nextSession),
              operation: { id: operationId, stick, destination },
            };
      });
    },
    [],
  );

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartMatchstickSession(current.session),
      );
      return next === current
        ? current
        : { ...next, liftedStick: null, operation: null, refusal: null };
    });
  }, []);

  const completeClearAnimation = useCallback(() => {
    setPlay((current) => {
      const next = completePlayClearAnimation(current);
      return next === current
        ? current
        : { ...next, operation: null, refusal: null };
    });
  }, []);

  return {
    ...gamePlay,
    problem: session.problem,
    board: session.puzzleState,
    liftedStick,
    operation,
    refusal,
    canRestart: canRestartMatchstickSession(session),
    liftStick,
    releaseStick,
    moveStick,
    restart,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
