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
  type LightUpInputMode,
  placeLightUpPlacement,
} from "@/games/light-up/puzzle/transitions";
import type { PressButton } from "@/games/press-button";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

type LightUpEditingCell = {
  cellIndex: number;
  /** 続けて押している間にカメラへ戻したら同じカメラとして扱うため、このマスに最後に置いていた番号を残す。 */
  reusableBulbId: number | null;
};

/** 外したカメラの記録は待ったで戻さないので、ここに含めない。 */
type LightUpSessionSnapshot = {
  puzzleState: LightUpPlacements;
  bulbIds: readonly (number | null)[];
  editingCell: LightUpEditingCell | null;
};

/**
 * 同じカメラを二重に数えないよう、カメラを番号で追う。押していたマスを離れた時点で置いてあった番号を `settledBulbIds` に入れ、
 * そこから盤面に無くなった番号を `removedBulbIds` に入れる。押している途中のマスで消えた番号は、離れるまで入れない。
 */
export type LightUpSession = GameSession<LightUpProblem, LightUpPlacements> & {
  inputCount: number;
  restartCount: number;
  undoCount: number;
  history: readonly LightUpSessionSnapshot[];
  /** `puzzleState` と同じ並び。 */
  bulbIds: readonly (number | null)[];
  nextBulbId: number;
  settledBulbIds: readonly number[];
  removedBulbIds: readonly number[];
  editingCell: LightUpEditingCell | null;
};

export type LightUpSessionResult = {
  elapsedMs: number;
  removedBulbCount: number;
  restartCount: number;
  undoCount: number;
  inputCount: number;
};

export type LightUpCellView = {
  square: LightUpSquare;
  placement: LightUpPlacement;
  lit: boolean;
  conflicting: boolean;
  clueState: LightUpClueState | null;
};

function listMissingSettledBulbIds(session: LightUpSession): number[] {
  const presentBulbIds = new Set(session.bulbIds);
  return session.settledBulbIds.filter((bulbId) => !presentBulbIds.has(bulbId));
}

function recordRemovedBulbs(session: LightUpSession): LightUpSession {
  const removed = new Set(session.removedBulbIds);
  const newlyRemoved = listMissingSettledBulbIds(session).filter(
    (bulbId) => !removed.has(bulbId),
  );
  return newlyRemoved.length === 0
    ? session
    : {
        ...session,
        removedBulbIds: [...session.removedBulbIds, ...newlyRemoved],
      };
}

function settleEditingCell(session: LightUpSession): LightUpSession {
  const editingBulbId =
    session.editingCell === null
      ? null
      : (session.bulbIds[session.editingCell.cellIndex] ?? null);
  const settledBulbIds =
    editingBulbId === null || session.settledBulbIds.includes(editingBulbId)
      ? session.settledBulbIds
      : [...session.settledBulbIds, editingBulbId];
  return recordRemovedBulbs({
    ...session,
    settledBulbIds,
    editingCell: null,
  });
}

export function takeLightUpSessionSnapshot(
  session: LightUpSession,
): LightUpSessionSnapshot {
  return {
    puzzleState: session.puzzleState,
    bulbIds: session.bulbIds,
    editingCell: session.editingCell,
  };
}

export function createLightUpSession(
  problem: LightUpProblem,
  startedAt: number,
): LightUpSession {
  assertLightUpProblem(problem);
  const puzzleState = createEmptyLightUpPlacements(problem.board);

  return {
    status: "playing",
    problem,
    puzzleState,
    startedAt,
    clearedAt: null,
    inputCount: 0,
    restartCount: 0,
    undoCount: 0,
    history: [],
    bulbIds: puzzleState.map(() => null),
    nextBulbId: 0,
    settledBulbIds: [],
    removedBulbIds: [],
    editingCell: null,
  };
}

function assignBulbId(
  session: LightUpSession,
  cellIndex: number,
  placement: LightUpPlacement,
): Pick<LightUpSession, "bulbIds" | "nextBulbId" | "editingCell"> {
  const editingCell = session.editingCell ?? {
    cellIndex,
    reusableBulbId: session.bulbIds[cellIndex] ?? null,
  };
  if (placement !== "bulb") {
    const bulbIds = [...session.bulbIds];
    bulbIds[cellIndex] = null;
    return { bulbIds, nextBulbId: session.nextBulbId, editingCell };
  }

  const bulbId = editingCell.reusableBulbId ?? session.nextBulbId;
  const bulbIds = [...session.bulbIds];
  bulbIds[cellIndex] = bulbId;
  return {
    bulbIds,
    nextBulbId:
      bulbId === session.nextBulbId
        ? session.nextBulbId + 1
        : session.nextBulbId,
    editingCell: { cellIndex, reusableBulbId: bulbId },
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
    ...assignBulbId(beforeInput, cellIndex, placement),
    puzzleState: placements,
    history: [...session.history, takeLightUpSessionSnapshot(session)],
    inputCount: session.inputCount + 1,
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

export function pressLightUpSessionCell(
  session: LightUpSession,
  cellIndex: number,
  button: PressButton,
  operatedAt: number,
  inputMode: LightUpInputMode = "bulb",
): LightUpSession {
  const placement = session.puzzleState[cellIndex];
  if (placement === undefined) {
    return session;
  }

  return placeLightUpSessionCell(
    session,
    cellIndex,
    getNextLightUpPlacement(placement, button, inputMode),
    operatedAt,
  );
}

export function restartLightUpSession(session: LightUpSession): LightUpSession {
  if (!canRestartLightUpSession(session)) {
    return session;
  }

  const settled = settleEditingCell(session);
  return recordRemovedBulbs({
    ...settled,
    puzzleState: createEmptyLightUpPlacements(session.problem.board),
    bulbIds: settled.bulbIds.map(() => null),
    history: [],
    restartCount: session.restartCount + 1,
  });
}

export function canRestartLightUpSession(session: LightUpSession): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.some((placement) => placement !== null)
  );
}

export function undoLightUpSession(session: LightUpSession): LightUpSession {
  if (session.status !== "playing") {
    return session;
  }

  const previous = session.history.at(-1);
  if (!previous) {
    return session;
  }

  return recordRemovedBulbs({
    ...session,
    ...previous,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  });
}

export function canUndoLightUpSession(session: LightUpSession): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function getLightUpSessionRemovedBulbCount(
  session: LightUpSession,
): number {
  return new Set([
    ...session.removedBulbIds,
    // 押している途中のマスで消えたカメラは、まだ `removedBulbIds` に入っていない。
    ...listMissingSettledBulbIds(session),
  ]).size;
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
