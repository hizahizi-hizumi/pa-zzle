import type { PressButton } from "@/games/press-button";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import {
  assertTentsProblem,
  type TentsProblem,
} from "@/games/tents/problem/problem";
import {
  createEmptyTentsPlacements,
  type TentsBoard,
  type TentsPlacement,
  type TentsPlacements,
  type TentsSquare,
} from "@/games/tents/puzzle/board";
import {
  findTentsRuleViolations,
  getTentsLineStates,
  isTentsSolved,
  type TentsLineState,
} from "@/games/tents/puzzle/rules";
import {
  getNextTentsPlacement,
  growTentsGrass,
  placeTentsPlacement,
  type TentsInputMode,
} from "@/games/tents/puzzle/transitions";

type TentsEditingCell = {
  cellIndex: number;
  /** 続けて押している間にテントへ戻したら同じテントとして扱うため、このマスに最後に張っていた番号を残す。 */
  reusableTentId: number | null;
};

/** 外したテントの記録は待ったで戻さないので、ここに含めない。 */
type TentsSessionSnapshot = {
  puzzleState: TentsPlacements;
  tentIds: readonly (number | null)[];
};

/**
 * 同じテントを二重に数えないよう、テントを番号で追う。押していたマスを離れた時点で張ってあった番号を `settledTentIds` に入れ、
 * そこから盤面に無くなった番号を `removedTentIds` に入れる。押している途中のマスで消えた番号は、離れるか、盤面を戻すか、
 * クリアするまで入れない。
 */
export type TentsSession = GameSession<TentsProblem, TentsPlacements> & {
  /** 1回のなぞりは1回と数える。 */
  inputCount: number;
  restartCount: number;
  undoCount: number;
  /** 同じマスを続けて押した間と、1回のなぞりを、それぞれ1つにまとめる。 */
  history: readonly TentsSessionSnapshot[];
  /** `puzzleState` と同じ並び。 */
  tentIds: readonly (number | null)[];
  nextTentId: number;
  settledTentIds: readonly number[];
  removedTentIds: readonly number[];
  /** `removedTentIds` のうち、その前に考え違いと数えた時に、もう張ってあったテントの数。 */
  alreadyPitchedRemovedTentCount: number;
  /** 最後に考え違いと数えた時の `nextTentId`。これより小さい番号のテントは、その時にもう張ってあった。 */
  tentIdEndAtLastMistake: number;
  editingCell: TentsEditingCell | null;
};

export type TentsSessionResult = {
  elapsedMs: number;
  removedTentCount: number;
  alreadyPitchedRemovedTentCount: number;
  restartCount: number;
  undoCount: number;
  inputCount: number;
};

export type TentsCellViolation =
  | "touching"
  | "treeless"
  | "same-tree"
  | "blocked"
  | "unpairable";

export type TentsCellView = {
  square: TentsSquare;
  placement: TentsPlacement;
  violations: readonly TentsCellViolation[];
};

export type TentsLineView = {
  tentCount: number;
  state: TentsLineState;
};

export type TentsBoardView = {
  size: number;
  cells: readonly TentsCellView[];
  rows: readonly TentsLineView[];
  columns: readonly TentsLineView[];
};

function recordRemovedTents(session: TentsSession): TentsSession {
  const keptOrRecordedTentIds = new Set([
    ...session.tentIds,
    ...session.removedTentIds,
  ]);
  const newlyRemoved = session.settledTentIds.filter(
    (tentId) => !keptOrRecordedTentIds.has(tentId),
  );
  if (newlyRemoved.length === 0) {
    return session;
  }
  const makesNewMistake = newlyRemoved.some(
    (tentId) => tentId >= session.tentIdEndAtLastMistake,
  );
  return {
    ...session,
    removedTentIds: [...session.removedTentIds, ...newlyRemoved],
    alreadyPitchedRemovedTentCount:
      session.alreadyPitchedRemovedTentCount +
      newlyRemoved.length -
      (makesNewMistake ? 1 : 0),
    tentIdEndAtLastMistake: makesNewMistake
      ? session.nextTentId
      : session.tentIdEndAtLastMistake,
  };
}

function settleEditingCell(session: TentsSession): TentsSession {
  const editingTentId =
    session.editingCell === null
      ? null
      : (session.tentIds[session.editingCell.cellIndex] ?? null);
  const settlesNewTent =
    editingTentId !== null && !session.settledTentIds.includes(editingTentId);
  return recordRemovedTents({
    ...session,
    settledTentIds: settlesNewTent
      ? [...session.settledTentIds, editingTentId]
      : session.settledTentIds,
    editingCell: null,
  });
}

/** 待ったで戻す1手分。 */
export function takeTentsSessionSnapshot({
  puzzleState,
  tentIds,
}: TentsSession): TentsSessionSnapshot {
  return { puzzleState, tentIds };
}

function pushHistory(session: TentsSession): readonly TentsSessionSnapshot[] {
  return [...session.history, takeTentsSessionSnapshot(session)];
}

export function createTentsSession(
  problem: TentsProblem,
  startedAt: number,
): TentsSession {
  assertTentsProblem(problem);
  const puzzleState = createEmptyTentsPlacements(problem.board);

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
    tentIds: puzzleState.map(() => null),
    nextTentId: 0,
    settledTentIds: [],
    removedTentIds: [],
    alreadyPitchedRemovedTentCount: 0,
    tentIdEndAtLastMistake: 0,
    editingCell: null,
  };
}

function assignTentId(
  session: TentsSession,
  cellIndex: number,
  placement: TentsPlacement,
): Pick<TentsSession, "tentIds" | "nextTentId" | "editingCell"> {
  const editingCell = session.editingCell ?? {
    cellIndex,
    reusableTentId: session.tentIds[cellIndex] ?? null,
  };
  const tentIds = [...session.tentIds];
  if (placement !== "tent") {
    tentIds[cellIndex] = null;
    return { tentIds, nextTentId: session.nextTentId, editingCell };
  }

  const tentId = editingCell.reusableTentId ?? session.nextTentId;
  tentIds[cellIndex] = tentId;
  return {
    tentIds,
    nextTentId:
      tentId === session.nextTentId
        ? session.nextTentId + 1
        : session.nextTentId,
    editingCell: { cellIndex, reusableTentId: tentId },
  };
}

/** 続けて押して押し始める前の姿に戻ったら、待ったで何も起きない1手を残さないよう、押さなかったことにする。 */
function dropUnchangedEdit(session: TentsSession): TentsSession {
  const cellIndex = session.editingCell?.cellIndex;
  const beforeEdit = session.history.at(-1);
  return cellIndex !== undefined &&
    beforeEdit?.puzzleState[cellIndex] === session.puzzleState[cellIndex]
    ? { ...session, history: session.history.slice(0, -1), editingCell: null }
    : session;
}

export function placeTentsSessionCell(
  session: TentsSession,
  cellIndex: number,
  placement: TentsPlacement,
  operatedAt: number,
): TentsSession {
  if (session.status !== "playing") {
    return session;
  }

  const placements = placeTentsPlacement(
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
  const next: TentsSession = {
    ...beforeInput,
    ...assignTentId(beforeInput, cellIndex, placement),
    puzzleState: placements,
    history: continuesEditing ? beforeInput.history : pushHistory(beforeInput),
    inputCount: session.inputCount + 1,
  };

  if (isTentsSolved(session.problem.board, placements)) {
    return {
      ...settleEditingCell(next),
      status: "cleared",
      clearedAt: operatedAt,
    };
  }
  return dropUnchangedEdit(next);
}

export function pressTentsSessionCell(
  session: TentsSession,
  cellIndex: number,
  button: PressButton,
  operatedAt: number,
  inputMode: TentsInputMode = "tent",
): TentsSession {
  const placement = session.puzzleState[cellIndex];
  if (placement === undefined) {
    return session;
  }

  return placeTentsSessionCell(
    session,
    cellIndex,
    getNextTentsPlacement(placement, button, inputMode),
    operatedAt,
  );
}

/** 1回のなぞり。張らない印はクリアの条件に入らないので、クリアになることは無い。 */
export function sweepTentsSessionGrass(
  session: TentsSession,
  sweptCellIndices: readonly number[],
): TentsSession {
  if (session.status !== "playing") {
    return session;
  }

  const placements = growTentsGrass(
    session.problem.board,
    session.puzzleState,
    sweptCellIndices,
  );
  if (placements === session.puzzleState) {
    return session;
  }

  const settled = settleEditingCell(session);
  return {
    ...settled,
    puzzleState: placements,
    history: pushHistory(settled),
    inputCount: session.inputCount + 1,
  };
}

export function canRestartTentsSession(session: TentsSession): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.some((placement) => placement !== null)
  );
}

export function restartTentsSession(session: TentsSession): TentsSession {
  if (!canRestartTentsSession(session)) {
    return session;
  }

  const settled = settleEditingCell(session);
  return recordRemovedTents({
    ...settled,
    puzzleState: createEmptyTentsPlacements(session.problem.board),
    tentIds: settled.tentIds.map(() => null),
    history: [],
    restartCount: session.restartCount + 1,
  });
}

export function canUndoTentsSession(session: TentsSession): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function undoTentsSession(session: TentsSession): TentsSession {
  const previous = session.history.at(-1);
  if (!canUndoTentsSession(session) || !previous) {
    return session;
  }

  return recordRemovedTents({
    ...session,
    ...previous,
    editingCell: null,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  });
}

export function getTentsSessionRemovedTentCount(session: TentsSession): number {
  return session.removedTentIds.length;
}

export function getTentsSessionResult(
  session: TentsSession,
): TentsSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    removedTentCount: getTentsSessionRemovedTentCount(session),
    alreadyPitchedRemovedTentCount: session.alreadyPitchedRemovedTentCount,
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    inputCount: session.inputCount,
  };
}

export function createTentsBoardView(
  board: TentsBoard,
  placements: TentsPlacements,
): TentsBoardView {
  const violations = findTentsRuleViolations(board, placements);
  const cellIndicesByViolation = {
    touching: violations.touchingTentIndices,
    treeless: violations.treelessTentIndices,
    "same-tree": violations.sameTreeTentIndices,
    blocked: violations.blockedTreeIndices,
    unpairable: violations.unpairableTreeIndices,
  } as const satisfies Record<TentsCellViolation, readonly number[]>;
  const lineStates = getTentsLineStates(board, placements);

  function createLineViews(
    tentCounts: readonly number[],
    states: readonly TentsLineState[],
  ): TentsLineView[] {
    return tentCounts.map((tentCount, line) => ({
      tentCount,
      state: states[line] ?? "short",
    }));
  }

  return {
    size: board.size,
    cells: board.squares.map((square, cellIndex) => ({
      square,
      placement: placements[cellIndex] ?? null,
      violations: (
        Object.keys(cellIndicesByViolation) as TentsCellViolation[]
      ).filter((violation) =>
        cellIndicesByViolation[violation].includes(cellIndex),
      ),
    })),
    rows: createLineViews(board.rowTentCounts, lineStates.rows),
    columns: createLineViews(board.columnTentCounts, lineStates.columns),
  };
}

export function getTentsSessionBoardView(
  session: TentsSession,
): TentsBoardView {
  return createTentsBoardView(session.problem.board, session.puzzleState);
}
