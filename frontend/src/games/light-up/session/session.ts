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
 * 同じマスを続けて押している間の記録。続けて押した間は1回の置き直しとして扱う。
 * - `reusableBulbId`: このマスに最後に置いていた電球の番号。続けて押す間に電球へ戻したら、同じ電球として扱う。
 */
type LightUpEditingCell = {
  cellIndex: number;
  reusableBulbId: number | null;
};

/** 待ったで戻すもの。外した電球の記録は戻さない。 */
type LightUpSessionSnapshot = {
  puzzleState: LightUpPlacements;
  bulbIds: readonly (number | null)[];
  editingCell: LightUpEditingCell | null;
};

/**
 * 電球は置くたびに番号を持ち、ほかのマスを押すか盤面を戻すかクリアして離れた時点で置いてあった電球を「置いた」とする。
 * 置いた電球が盤面から消えたら、押して外しても、待ったや盤面を戻すで消しても、外した電球に数える。
 * 外した記録は待ったで戻さず、待ったで戻った同じ電球をもう一度外しても数え直さない。
 */
export type LightUpSession = GameSession<LightUpProblem, LightUpPlacements> & {
  /** 白いマスを押した回数。 */
  inputCount: number;
  restartCount: number;
  undoCount: number;
  /** 待ったで戻せる盤面操作の履歴。古い順。 */
  history: readonly LightUpSessionSnapshot[];
  /** マスごとの、置いてある電球の番号。電球が無ければ `null`。 */
  bulbIds: readonly (number | null)[];
  nextBulbId: number;
  /** 置いた電球の番号。 */
  settledBulbIds: readonly number[];
  /** 外した電球の番号。押している途中のマスで消えている電球は、離れるまでここに入れない。 */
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

/** 押していたマスを離れる。そのマスの電球を置いたものにし、消えた電球を外した電球に記録する。 */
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

function takeSnapshot(session: LightUpSession): LightUpSessionSnapshot {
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

/** 置いたマスの電球の番号を決める。続けて押す間に電球へ戻したら、前の番号を使う。 */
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
    history: [...session.history, takeSnapshot(session)],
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

/** 置いた電球は全部外した電球になる。盤面を戻す前の操作は待ったで戻せない。 */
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

/** 電球も印も無い盤面は、最初の盤面と同じなので戻せない。 */
export function canRestartLightUpSession(session: LightUpSession): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.some((placement) => placement !== null)
  );
}

/** 盤面と押していたマスを操作前へ戻す。置いた電球が消えたら外した電球に数え、外した記録と押した回数は戻さない。 */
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

/** 押している途中のマスで消えている、置いた電球も数える。続けて押して電球へ戻せば数えなくなる。 */
export function getLightUpSessionRemovedBulbCount(
  session: LightUpSession,
): number {
  return new Set([
    ...session.removedBulbIds,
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
