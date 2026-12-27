import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import {
  assertShuttleParkingProblem,
  type ShuttleParkingProblem,
} from "@/games/shuttle-parking/problem/problem";
import {
  exitShuttleParkingCarGuarded,
  isShuttleParkingGuardedStuck,
  type ShuttleParkingGuardedExitBlock,
} from "@/games/shuttle-parking/puzzle/guarded-exit";
import type {
  ShuttleParkingCarId,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  isShuttleParkingCleared,
  type ShuttleParkingBoardingEvent,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

export type ShuttleParkingSession = GameSession<
  ShuttleParkingProblem,
  ShuttleParkingState
> & {
  history: readonly ShuttleParkingState[];
  exitCount: number;
  blockedExitCount: number;
  /** 手詰まりになった回数。戻しても減らさない。 */
  stuckCount: number;
  undoCount: number;
  restartCount: number;
};

export type ShuttleParkingSessionExitAttempt =
  | {
      outcome: "ignored";
      carId: ShuttleParkingCarId;
      session: ShuttleParkingSession;
    }
  | ({
      outcome: "blocked";
      carId: ShuttleParkingCarId;
      session: ShuttleParkingSession;
    } & ShuttleParkingGuardedExitBlock)
  | {
      outcome: "exited";
      carId: ShuttleParkingCarId;
      side: ShuttleParkingSide;
      events: readonly ShuttleParkingBoardingEvent[];
      session: ShuttleParkingSession;
    };

export type ShuttleParkingSessionResult = {
  elapsedMs: number;
  exitCount: number;
  blockedExitCount: number;
  stuckCount: number;
  undoCount: number;
  restartCount: number;
};

export function createShuttleParkingSession(
  problem: ShuttleParkingProblem,
  startedAt: number,
): ShuttleParkingSession {
  assertShuttleParkingProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createShuttleParkingInitialState(problem),
    history: [],
    startedAt,
    clearedAt: null,
    exitCount: 0,
    blockedExitCount: 0,
    stuckCount: 0,
    undoCount: 0,
    restartCount: 0,
  };
}

export function attemptShuttleParkingSessionExit(
  session: ShuttleParkingSession,
  carId: ShuttleParkingCarId,
  attemptedAt: number,
): ShuttleParkingSessionExitAttempt {
  if (session.status !== "playing") {
    return { outcome: "ignored", carId, session };
  }

  const exit = exitShuttleParkingCarGuarded(
    session.problem,
    session.puzzleState,
    carId,
  );
  switch (exit.outcome) {
    case "not-parked":
      return { outcome: "ignored", carId, session };
    case "blocked": {
      const { outcome, ...block } = exit;
      return {
        outcome,
        carId,
        ...block,
        session: {
          ...session,
          blockedExitCount: session.blockedExitCount + 1,
        },
      };
    }
    case "exited": {
      const cleared = isShuttleParkingCleared(session.problem, exit.state);
      const exited: ShuttleParkingSession = {
        ...session,
        status: cleared ? "cleared" : "playing",
        puzzleState: exit.state,
        history: [...session.history, session.puzzleState],
        clearedAt: cleared ? attemptedAt : null,
        exitCount: session.exitCount + 1,
      };
      return {
        outcome: "exited",
        carId,
        side: exit.side,
        events: exit.events,
        session: isShuttleParkingSessionStuck(exited)
          ? { ...exited, stuckCount: exited.stuckCount + 1 }
          : exited,
      };
    }
  }
}

export function undoShuttleParkingSession(
  session: ShuttleParkingSession,
): ShuttleParkingSession {
  if (!canUndoShuttleParkingSession(session)) return session;

  return {
    ...session,
    puzzleState: session.history.at(-1)!,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  };
}

export function isShuttleParkingSessionStuck(
  session: ShuttleParkingSession,
): boolean {
  return (
    session.status === "playing" &&
    isShuttleParkingGuardedStuck(session.problem, session.puzzleState)
  );
}

export function restartShuttleParkingSession(
  session: ShuttleParkingSession,
): ShuttleParkingSession {
  if (!canRestartShuttleParkingSession(session)) return session;

  return {
    ...session,
    puzzleState: createShuttleParkingInitialState(session.problem),
    history: [],
    restartCount: session.restartCount + 1,
  };
}

export function canUndoShuttleParkingSession(
  session: ShuttleParkingSession,
): boolean {
  return session.status === "playing" && session.history.length > 0;
}

/** 出た車は戻らないので、履歴があれば初期状態ではない。 */
export function canRestartShuttleParkingSession(
  session: ShuttleParkingSession,
): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function getShuttleParkingSessionResult(
  session: ShuttleParkingSession,
): ShuttleParkingSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) return null;

  return {
    elapsedMs,
    exitCount: session.exitCount,
    blockedExitCount: session.blockedExitCount,
    stuckCount: session.stuckCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  };
}
