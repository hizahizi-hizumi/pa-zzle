import {
  assertLightsOffProblem,
  type LightsOffProblem,
} from "@/games/lights-off/problem/problem";
import type { LightsOffCellFlags } from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import { pressLightsOffCell } from "@/games/lights-off/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** `puzzleState` は、今の明かり。 */
export type LightsOffSession = GameSession<
  LightsOffProblem,
  LightsOffCellFlags
> & {
  /** 続けて同じマスを2回押した手は、押し間違いの直しか様子見なので数えない。盤面を戻しても引き継ぐ。 */
  moveCount: number;
  /** 続けてもう一度押したら、数えた手を取り消すマス。 */
  cancellableCellIndex: number | null;
};

export type LightsOffSessionResult = {
  elapsedMs: number;
  moveCount: number;
};

export function createLightsOffSession(
  problem: LightsOffProblem,
  startedAt: number,
): LightsOffSession {
  assertLightsOffProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: problem.initialLights,
    startedAt,
    clearedAt: null,
    moveCount: 0,
    cancellableCellIndex: null,
  };
}

export function pressLightsOffSessionCell(
  session: LightsOffSession,
  cellIndex: number,
  pressedAt: number,
): LightsOffSession {
  if (session.status !== "playing") {
    return session;
  }

  const lights = pressLightsOffCell(
    session.problem.board,
    session.puzzleState,
    cellIndex,
  );
  if (lights === session.puzzleState) {
    return session;
  }

  const cancelled = cellIndex === session.cancellableCellIndex;
  const pressed: LightsOffSession = {
    ...session,
    puzzleState: lights,
    moveCount: session.moveCount + (cancelled ? -1 : 1),
    cancellableCellIndex: cancelled ? null : cellIndex,
  };
  return areAllLightsOff(lights)
    ? { ...pressed, status: "cleared", clearedAt: pressedAt }
    : pressed;
}

export function canRestartLightsOffSession({
  status,
  problem,
  puzzleState,
}: LightsOffSession): boolean {
  return (
    status === "playing" &&
    puzzleState.some(
      (lit, cellIndex) => lit !== problem.initialLights[cellIndex],
    )
  );
}

export function restartLightsOffSession(
  session: LightsOffSession,
): LightsOffSession {
  return canRestartLightsOffSession(session)
    ? {
        ...session,
        puzzleState: session.problem.initialLights,
        cancellableCellIndex: null,
      }
    : session;
}

export function getLightsOffSessionResult(
  session: LightsOffSession,
): LightsOffSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : { elapsedMs, moveCount: session.moveCount };
}
