import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import {
  assertSkyscrapersProblem,
  type SkyscrapersProblem,
} from "@/games/skyscrapers/problem/problem";
import {
  createEmptySkyscrapersCity,
  isSameSkyscrapersViewpoint,
  isSkyscrapersCellIndex,
  isSkyscrapersCityEmpty,
  listSkyscrapersSightline,
  type SkyscrapersCity,
  type SkyscrapersHeights,
  type SkyscrapersLotHeight,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import { isSkyscrapersSolved } from "@/games/skyscrapers/puzzle/rules";
import {
  clearSkyscrapersLot,
  toggleSkyscraper,
  toggleSkyscrapersMemo,
} from "@/games/skyscrapers/puzzle/transitions";

export type SkyscrapersInputMode = "building" | "memo";

type SkyscrapersSessionHistoryEntry = {
  puzzleState: SkyscrapersCity;
  cellIndex: number;
};

/** 1つのマスを触り始めてから、ほかのマスへ移るか盤面を戻すまでに起きた高さの変化。 */
export type SkyscrapersHeightChange = {
  cellIndex: number;
  before: SkyscrapersLotHeight;
  after: SkyscrapersLotHeight;
};

/**
 * 同じマスの中での建て直しを数えないよう、触っているマスの高さの変化は、そのマスを離れたときに
 * `settledHeights` と比べて `heightChanges` へ1つにまとめる。
 */
export type SkyscrapersSession = GameSession<
  SkyscrapersProblem,
  SkyscrapersCity
> & {
  selectedCellIndex: number | null;
  viewpoint: SkyscrapersViewpoint | null;
  history: readonly SkyscrapersSessionHistoryEntry[];
  editingCellIndex: number | null;
  settledHeights: SkyscrapersHeights;
  heightChanges: readonly SkyscrapersHeightChange[];
  undoCount: number;
  restartCount: number;
};

/** `retractionCount` は、一度建てたビルが、そのマスから消えたか別の高さに変わった数。 */
export type SkyscrapersSessionResult = {
  elapsedMs: number;
  retractionCount: number;
  undoCount: number;
  restartCount: number;
};

function findEditingHeightChange({
  editingCellIndex,
  settledHeights,
  puzzleState,
}: SkyscrapersSession): SkyscrapersHeightChange | null {
  if (editingCellIndex === null) {
    return null;
  }
  const before = settledHeights[editingCellIndex] ?? null;
  const after = puzzleState.heights[editingCellIndex] ?? null;
  return before === after
    ? null
    : { cellIndex: editingCellIndex, before, after };
}

function leaveEditingCell(session: SkyscrapersSession): SkyscrapersSession {
  if (session.editingCellIndex === null) {
    return session;
  }
  const change = findEditingHeightChange(session);
  return change === null
    ? { ...session, editingCellIndex: null }
    : {
        ...session,
        editingCellIndex: null,
        settledHeights: session.settledHeights.with(
          change.cellIndex,
          change.after,
        ),
        heightChanges: [...session.heightChanges, change],
      };
}

function moveToCell(
  session: SkyscrapersSession,
  cellIndex: number,
): SkyscrapersSession {
  return session.editingCellIndex === cellIndex
    ? session
    : { ...leaveEditingCell(session), editingCellIndex: cellIndex };
}

export function createSkyscrapersSession(
  problem: SkyscrapersProblem,
  startedAt: number,
): SkyscrapersSession {
  assertSkyscrapersProblem(problem);
  const puzzleState = createEmptySkyscrapersCity(problem.board.size);
  return {
    status: "playing",
    problem,
    puzzleState,
    startedAt,
    clearedAt: null,
    selectedCellIndex: null,
    viewpoint: null,
    history: [],
    editingCellIndex: null,
    settledHeights: puzzleState.heights,
    heightChanges: [],
    undoCount: 0,
    restartCount: 0,
  };
}

function moveSelection(
  session: SkyscrapersSession,
  cellIndex: number,
): SkyscrapersSession {
  const { viewpoint, problem } = session;
  const keepsView =
    viewpoint !== null &&
    listSkyscrapersSightline(problem.board.size, viewpoint).includes(cellIndex);
  return {
    ...moveToCell(session, cellIndex),
    selectedCellIndex: cellIndex,
    viewpoint: keepsView ? viewpoint : null,
  };
}

export function selectSkyscrapersSessionCell(
  session: SkyscrapersSession,
  cellIndex: number,
): SkyscrapersSession {
  return session.status !== "playing" ||
    session.selectedCellIndex === cellIndex ||
    !isSkyscrapersCellIndex(session.problem.board.size, cellIndex)
    ? session
    : moveSelection(session, cellIndex);
}

export function toggleSkyscrapersSessionViewpoint(
  session: SkyscrapersSession,
  viewpoint: SkyscrapersViewpoint,
): SkyscrapersSession {
  if (session.status !== "playing") {
    return session;
  }
  return {
    ...session,
    viewpoint: isSameSkyscrapersViewpoint(session.viewpoint, viewpoint)
      ? null
      : viewpoint,
  };
}

function changeCity(
  session: SkyscrapersSession,
  cellIndex: number,
  puzzleState: SkyscrapersCity,
  changedAt: number,
): SkyscrapersSession {
  const { board } = session.problem;
  const changed: SkyscrapersSession = {
    ...moveToCell(session, cellIndex),
    puzzleState,
    history: [
      ...session.history,
      { puzzleState: session.puzzleState, cellIndex },
    ],
  };
  if (!isSkyscrapersSolved(board, puzzleState.heights)) {
    return changed;
  }
  return {
    ...leaveEditingCell(changed),
    status: "cleared",
    clearedAt: changedAt,
    selectedCellIndex: null,
    viewpoint: null,
  };
}

/** `buildingHeight` は、建てたビルか消したビルの高さ。 */
export type SkyscrapersLotChange = { cellIndex: number } & (
  | { type: "built" | "demolished"; buildingHeight: number }
  | { type: "memo-written" | "memo-erased" }
);

export type SkyscrapersSessionInput = {
  session: SkyscrapersSession;
  /** 受け付けなかったら `null`。 */
  change: SkyscrapersLotChange | null;
};

export function describeSkyscrapersLotChange(
  before: SkyscrapersCity,
  after: SkyscrapersCity,
  cellIndex: number,
): SkyscrapersLotChange {
  const heightBefore = before.heights[cellIndex] ?? null;
  const heightAfter = after.heights[cellIndex] ?? null;
  if (heightAfter !== null && heightAfter !== heightBefore) {
    return { cellIndex, type: "built", buildingHeight: heightAfter };
  }
  if (heightBefore !== null && heightAfter === null) {
    return { cellIndex, type: "demolished", buildingHeight: heightBefore };
  }
  const memoCountBefore = before.memos[cellIndex]?.length ?? 0;
  const memoCountAfter = after.memos[cellIndex]?.length ?? 0;
  return {
    cellIndex,
    type: memoCountAfter > memoCountBefore ? "memo-written" : "memo-erased",
  };
}

function changeSelectedLot(
  session: SkyscrapersSession,
  changedAt: number,
  changeCityAt: (city: SkyscrapersCity, cellIndex: number) => SkyscrapersCity,
): SkyscrapersSessionInput {
  const { selectedCellIndex: cellIndex, puzzleState } = session;
  if (session.status !== "playing" || cellIndex === null) {
    return { session, change: null };
  }
  const changed = changeCityAt(puzzleState, cellIndex);
  return changed === puzzleState
    ? { session, change: null }
    : {
        session: changeCity(session, cellIndex, changed, changedAt),
        change: describeSkyscrapersLotChange(puzzleState, changed, cellIndex),
      };
}

export function inputSkyscrapersSessionHeight(
  session: SkyscrapersSession,
  inputMode: SkyscrapersInputMode,
  height: number,
  inputAt: number,
): SkyscrapersSessionInput {
  const { size } = session.problem.board;
  const toggle =
    inputMode === "memo" ? toggleSkyscrapersMemo : toggleSkyscraper;
  return changeSelectedLot(session, inputAt, (city, cellIndex) =>
    toggle(size, city, cellIndex, height),
  );
}

export function clearSkyscrapersSessionLot(
  session: SkyscrapersSession,
  clearedAt: number,
): SkyscrapersSessionInput {
  return changeSelectedLot(session, clearedAt, clearSkyscrapersLot);
}

export function canInputSkyscrapersSessionHeight(
  { status, selectedCellIndex, puzzleState }: SkyscrapersSession,
  inputMode: SkyscrapersInputMode,
): boolean {
  return (
    status === "playing" &&
    selectedCellIndex !== null &&
    (inputMode === "building" ||
      puzzleState.heights[selectedCellIndex] === null)
  );
}

export function canUndoSkyscrapersSession({
  status,
  history,
}: SkyscrapersSession): boolean {
  return status === "playing" && history.length > 0;
}

export function undoSkyscrapersSession(
  session: SkyscrapersSession,
): SkyscrapersSession {
  const previous = session.history.at(-1);
  if (session.status !== "playing" || !previous) {
    return session;
  }
  return {
    ...moveSelection(session, previous.cellIndex),
    puzzleState: previous.puzzleState,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  };
}

export function canRestartSkyscrapersSession({
  status,
  puzzleState,
}: SkyscrapersSession): boolean {
  return status === "playing" && !isSkyscrapersCityEmpty(puzzleState);
}

export function restartSkyscrapersSession(
  session: SkyscrapersSession,
): SkyscrapersSession {
  if (!canRestartSkyscrapersSession(session)) {
    return session;
  }
  const left = leaveEditingCell(session);
  const puzzleState = createEmptySkyscrapersCity(session.problem.board.size);
  const demolished = left.settledHeights.flatMap(
    (before, cellIndex): SkyscrapersHeightChange[] =>
      before === null ? [] : [{ cellIndex, before, after: null }],
  );
  return {
    ...left,
    puzzleState,
    history: [],
    settledHeights: puzzleState.heights,
    heightChanges: [...left.heightChanges, ...demolished],
    restartCount: session.restartCount + 1,
  };
}

export function countSkyscrapersSessionRetractions(
  session: SkyscrapersSession,
): number {
  const editingChange = findEditingHeightChange(session);
  return [
    ...session.heightChanges,
    ...(editingChange === null ? [] : [editingChange]),
  ].filter(({ before }) => before !== null).length;
}

export function getSkyscrapersSessionResult(
  session: SkyscrapersSession,
): SkyscrapersSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        retractionCount: countSkyscrapersSessionRetractions(session),
        undoCount: session.undoCount,
        restartCount: session.restartCount,
      };
}
