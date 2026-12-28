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

type LightsOffLastPress = {
  cellIndex: number;
  /** このマスを続けて押し始める前から、印が付いていたか。 */
  startedMarked: boolean;
};

/** `puzzleState` は、奇数回押したマス。盤には印で見せる。 */
export type LightsOffSession = GameSession<
  LightsOffProblem,
  LightsOffCellFlags
> & {
  pressCount: number;
  /**
   * ほかのマスを押した後に消した印と、盤面を戻して消えた印の数。続けて同じマスを押している間に付けて消した印は数えず、消して
   * 付け直した印は数から外す。
   */
  removedMarkCount: number;
  restartCount: number;
  lastPress: LightsOffLastPress | null;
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
    lastPress: null,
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

/** 続けて押し始める前から付いていた印を、消したら1つ増やし、付け直したら1つ戻す。 */
function getRemovedMarkCountChange(
  { startedMarked }: LightsOffLastPress,
  marked: boolean,
): number {
  if (!startedMarked) {
    return 0;
  }
  return marked ? -1 : 1;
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

  const lastPress =
    session.lastPress?.cellIndex === cellIndex
      ? session.lastPress
      : { cellIndex, startedMarked: session.puzzleState[cellIndex] === true };
  const pressed: LightsOffSession = {
    ...session,
    puzzleState: presses,
    pressCount: session.pressCount + 1,
    removedMarkCount:
      session.removedMarkCount +
      getRemovedMarkCountChange(lastPress, presses[cellIndex] === true),
    lastPress,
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
    lastPress: null,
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
