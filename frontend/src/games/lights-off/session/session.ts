import {
  assertLightsOffProblem,
  type LightsOffProblem,
} from "@/games/lights-off/problem/problem";
import {
  createEmptyLightsOffCellFlags,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import {
  applyLightsOffPresses,
  areAllLightsOff,
} from "@/games/lights-off/puzzle/rules";
import { toggleLightsOffPress } from "@/games/lights-off/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** `puzzleState` は、奇数回押したマス。盤には印で見せる。 */
export type LightsOffSession = GameSession<
  LightsOffProblem,
  LightsOffCellFlags
> & {
  pressCount: number;
  /** ほかのマスを押した後に消した印と、盤面を戻して消えた印の数。続けて同じマスを押して消した印は数えない。 */
  removedMarkCount: number;
  restartCount: number;
  lastPressedCellIndex: number | null;
};

export type LightsOffSessionResult = {
  elapsedMs: number;
  pressCount: number;
  markedCellCount: number;
  removedMarkCount: number;
  restartCount: number;
};

export function createLightsOffSession(
  problem: LightsOffProblem,
  startedAt: number,
): LightsOffSession {
  assertLightsOffProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createEmptyLightsOffCellFlags(problem.board),
    startedAt,
    clearedAt: null,
    pressCount: 0,
    removedMarkCount: 0,
    restartCount: 0,
    lastPressedCellIndex: null,
  };
}

export function getLightsOffSessionLights({
  problem,
  puzzleState,
}: LightsOffSession): LightsOffCellFlags {
  return applyLightsOffPresses(
    problem.board,
    problem.initialLights,
    puzzleState,
  );
}

export function countLightsOffSessionMarkedCells({
  puzzleState,
}: LightsOffSession): number {
  return listFlaggedLightsOffCells(puzzleState).length;
}

export function pressLightsOffSessionCell(
  session: LightsOffSession,
  cellIndex: number,
  pressedAt: number,
): LightsOffSession {
  if (session.status !== "playing") {
    return session;
  }

  const presses = toggleLightsOffPress(
    session.problem.board,
    session.puzzleState,
    cellIndex,
  );
  if (presses === session.puzzleState) {
    return session;
  }

  const pressed: LightsOffSession = {
    ...session,
    puzzleState: presses,
    pressCount: session.pressCount + 1,
    // 付けた直後の印は、押し間違いの直しか様子見なので、押し直して消しても数えない。
    removedMarkCount:
      session.removedMarkCount +
      (session.puzzleState[cellIndex] &&
      cellIndex !== session.lastPressedCellIndex
        ? 1
        : 0),
    lastPressedCellIndex: cellIndex,
  };
  return areAllLightsOff(getLightsOffSessionLights(pressed))
    ? { ...pressed, status: "cleared", clearedAt: pressedAt }
    : pressed;
}

export function canRestartLightsOffSession(session: LightsOffSession): boolean {
  return (
    session.status === "playing" &&
    countLightsOffSessionMarkedCells(session) > 0
  );
}

export function restartLightsOffSession(
  session: LightsOffSession,
): LightsOffSession {
  if (!canRestartLightsOffSession(session)) {
    return session;
  }

  return {
    ...session,
    puzzleState: createEmptyLightsOffCellFlags(session.problem.board),
    removedMarkCount:
      session.removedMarkCount + countLightsOffSessionMarkedCells(session),
    restartCount: session.restartCount + 1,
    lastPressedCellIndex: null,
  };
}

export function getLightsOffSessionResult(
  session: LightsOffSession,
): LightsOffSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    pressCount: session.pressCount,
    markedCellCount: countLightsOffSessionMarkedCells(session),
    removedMarkCount: session.removedMarkCount,
    restartCount: session.restartCount,
  };
}
