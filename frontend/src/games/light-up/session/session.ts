import {
  assertLightUpProblem,
  type LightUpProblem,
} from "@/games/light-up/problem/problem";
import {
  createEmptyLightUpPlacements,
  type LightUpBoard,
  type LightUpPlacement,
  type LightUpPlacements,
  type LightUpSquare,
} from "@/games/light-up/puzzle/board";
import {
  findLightUpRuleViolations,
  getLightUpClueState,
  isLightUpSolved,
  type LightUpClueState,
  listLightUpLitCells,
} from "@/games/light-up/puzzle/rules";
import {
  getNextLightUpPlacement,
  type LightUpCycleDirection,
  placeLightUpPlacement,
} from "@/games/light-up/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/**
 * 同じマスを続けて押している間の記録。押し始める前に置いていたものと比べ、続けて押した間を1回の置き直しとして扱う。
 */
type LightUpEditingCell = {
  cellIndex: number;
  placementBeforeEditing: LightUpPlacement;
};

type LightUpSessionSnapshot = {
  puzzleState: LightUpPlacements;
  settledRemovedBulbCount: number;
  editingCell: LightUpEditingCell | null;
};

export type LightUpSession = GameSession<LightUpProblem, LightUpPlacements> & {
  /** 白いマスを押した回数。 */
  inputCount: number;
  restartCount: number;
  undoCount: number;
  /** 待ったで戻せる盤面操作の履歴。古い順。 */
  history: readonly LightUpSessionSnapshot[];
  /** 押し終えたマスで確定した、電球を外した回数。押している途中のマスは `editingCell` から数える。 */
  settledRemovedBulbCount: number;
  editingCell: LightUpEditingCell | null;
};

export type LightUpSessionResult = {
  elapsedMs: number;
  removedBulbCount: number;
  restartCount: number;
  undoCount: number;
  inputCount: number;
};

/**
 * 盤面の1マスの見え方。
 * - `lit`: 電球に照らされた白いマス。
 * - `conflicting`: ほかの電球と照らし合う電球。
 * - `clueState`: 数字のある黒いマスの比べ。それ以外は `null`。
 */
export type LightUpCellView = {
  square: LightUpSquare;
  placement: LightUpPlacement;
  lit: boolean;
  conflicting: boolean;
  clueState: LightUpClueState | null;
};

/** 押し始める前に置いていた電球を、続けて押した後に電球でなくしたら、電球を外したことになる。 */
function isBulbRemoval(
  placements: LightUpPlacements,
  editingCell: LightUpEditingCell | null,
): boolean {
  return (
    editingCell?.placementBeforeEditing === "bulb" &&
    placements[editingCell.cellIndex] !== "bulb"
  );
}

function takeSnapshot(session: LightUpSession): LightUpSessionSnapshot {
  return {
    puzzleState: session.puzzleState,
    settledRemovedBulbCount: session.settledRemovedBulbCount,
    editingCell: session.editingCell,
  };
}

function settleEditingCell(session: LightUpSession): LightUpSession {
  return {
    ...session,
    settledRemovedBulbCount: getLightUpSessionRemovedBulbCount(session),
    editingCell: null,
  };
}

export function createLightUpSession(
  problem: LightUpProblem,
  startedAt: number,
): LightUpSession {
  assertLightUpProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createEmptyLightUpPlacements(problem.board),
    startedAt,
    clearedAt: null,
    inputCount: 0,
    restartCount: 0,
    undoCount: 0,
    history: [],
    settledRemovedBulbCount: 0,
    editingCell: null,
  };
}

export function placeLightUpSessionCell(
  session: LightUpSession,
  cellIndex: number,
  placement: LightUpPlacement,
  operatedAt: number,
): LightUpSession {
  if (session.status !== "playing") {
    return session;
  }

  const placements = placeLightUpPlacement(
    session.problem.board,
    session.puzzleState,
    cellIndex,
    placement,
  );
  if (placements === session.puzzleState) {
    return session;
  }

  const continuesEditing = session.editingCell?.cellIndex === cellIndex;
  const beforeInput = continuesEditing ? session : settleEditingCell(session);
  const next: LightUpSession = {
    ...beforeInput,
    puzzleState: placements,
    history: [...session.history, takeSnapshot(session)],
    inputCount: session.inputCount + 1,
    editingCell: beforeInput.editingCell ?? {
      cellIndex,
      placementBeforeEditing: session.puzzleState[cellIndex] ?? null,
    },
  };

  if (!isLightUpSolved(session.problem.board, placements)) {
    return next;
  }

  return {
    ...settleEditingCell(next),
    status: "cleared",
    clearedAt: operatedAt,
  };
}

export function cycleLightUpSessionCell(
  session: LightUpSession,
  cellIndex: number,
  direction: LightUpCycleDirection,
  operatedAt: number,
): LightUpSession {
  const placement = session.puzzleState[cellIndex];
  if (placement === undefined) {
    return session;
  }

  return placeLightUpSessionCell(
    session,
    cellIndex,
    getNextLightUpPlacement(placement, direction),
    operatedAt,
  );
}

/** 盤面を戻す前の操作は待ったで戻せない。 */
export function restartLightUpSession(session: LightUpSession): LightUpSession {
  if (!canRestartLightUpSession(session)) {
    return session;
  }

  return {
    ...settleEditingCell(session),
    puzzleState: createEmptyLightUpPlacements(session.problem.board),
    history: [],
    restartCount: session.restartCount + 1,
  };
}

/** 電球も印も無い盤面は、最初の盤面と同じなので戻せない。 */
export function canRestartLightUpSession(session: LightUpSession): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.some((placement) => placement !== null)
  );
}

/** 電球を外した記録は操作前へ戻し、押した回数は押した事実として戻さない。 */
export function undoLightUpSession(session: LightUpSession): LightUpSession {
  if (session.status !== "playing") {
    return session;
  }

  const previous = session.history.at(-1);
  if (!previous) {
    return session;
  }

  return {
    ...session,
    ...previous,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  };
}

export function canUndoLightUpSession(session: LightUpSession): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function getLightUpSessionRemovedBulbCount(
  session: LightUpSession,
): number {
  return (
    session.settledRemovedBulbCount +
    (isBulbRemoval(session.puzzleState, session.editingCell) ? 1 : 0)
  );
}

export function getLightUpSessionResult(
  session: LightUpSession,
): LightUpSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    removedBulbCount: getLightUpSessionRemovedBulbCount(session),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    inputCount: session.inputCount,
  };
}

/** 本番の判定で、照らされたマス・照らし合う電球・数字の比べを求める。遊び方の図も同じ見え方にするため、この関数から作る。 */
export function createLightUpCellViews(
  board: LightUpBoard,
  placements: LightUpPlacements,
): LightUpCellView[] {
  const lit = listLightUpLitCells(board, placements);
  const conflicting = new Set(
    findLightUpRuleViolations(board, placements).conflictingBulbIndices,
  );

  return board.squares.map(function createCellView(square, cellIndex) {
    return {
      square,
      placement: placements[cellIndex] ?? null,
      lit: lit[cellIndex] ?? false,
      conflicting: conflicting.has(cellIndex),
      clueState: getLightUpClueState(board, placements, cellIndex),
    };
  });
}

export function getLightUpSessionCellViews(
  session: LightUpSession,
): LightUpCellView[] {
  return createLightUpCellViews(session.problem.board, session.puzzleState);
}
