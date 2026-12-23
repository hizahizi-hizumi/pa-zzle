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

/** 触っているマス。ほかのマスへ移るか、盤面を戻すまで続く。 */
type SkyscrapersEditingLot = {
  cellIndex: number;
  /** 触り始める前から建っていたビルが、そのままの高さで残っている。 */
  keepsEarlierBuilding: boolean;
};

/**
 * 建て直しは、ほかのマスを選んだ後で、建てたビルを消すか別の高さに変えたら1回と数える。
 * 押し間違いの直しと見分けられない、同じマスの中での建て直しは数えない。
 * 1回の読み違いを棟の数だけ重くしないよう、間に何も建てずに続けて消したビルは、まとめて1回にする。
 * 「続けて」が途切れるのは、高さを押して建てたときだけにする。建て替えも建てることを含むので、消した直後でもまとめない。
 * 待ったで戻って建つビルでは途切れず、続けた待ったが何棟を消しても変えても1回になる。
 * どの操作で消えても同じに数え、数えた分は、後で元に戻しても減らさない。
 * 1回の間違いとその直しを2回と数えないよう、別の高さに変えたビルを元の高さへ戻す分は数えない。
 */
export type SkyscrapersSession = GameSession<
  SkyscrapersProblem,
  SkyscrapersCity
> & {
  selectedCellIndex: number | null;
  viewpoint: SkyscrapersViewpoint | null;
  history: readonly SkyscrapersSessionHistoryEntry[];
  editingLot: SkyscrapersEditingLot | null;
  /** 建て直しを数えてから、まだ高さを押して建てていない。待ったの建て直しも含む。 */
  demolishing: boolean;
  /**
   * マスごとの、消すか変えたビルの前の高さを、古い順に並べたもの。
   * 戻した高さから後ろは除き、消した後で別の高さを建てたら空にする。
   */
  replacedHeights: readonly (readonly number[])[];
  retractionCount: number;
  undoCount: number;
  restartCount: number;
};

/** `retractionCount` は、建て直しの回数（`SkyscrapersSession`）。 */
export type SkyscrapersSessionResult = {
  elapsedMs: number;
  retractionCount: number;
  undoCount: number;
  restartCount: number;
};

function moveToCell(
  session: SkyscrapersSession,
  cellIndex: number,
): SkyscrapersSession {
  return session.editingLot?.cellIndex === cellIndex
    ? session
    : {
        ...session,
        editingLot: {
          cellIndex,
          keepsEarlierBuilding: session.puzzleState.heights[cellIndex] !== null,
        },
      };
}

type SkyscrapersCityReplacement = {
  cellIndex: number;
  puzzleState: SkyscrapersCity;
  cause: "input" | "undo";
};

/** `cellIndex` のマスを `puzzleState` のものに変え、建て直しを数える。 */
function replaceCity(
  session: SkyscrapersSession,
  { cellIndex, puzzleState, cause }: SkyscrapersCityReplacement,
): SkyscrapersSession {
  const moved = moveToCell(session, cellIndex);
  const before = session.puzzleState.heights[cellIndex] ?? null;
  const height = puzzleState.heights[cellIndex] ?? null;
  if (height === before) {
    return { ...moved, puzzleState };
  }
  const editingLot = { cellIndex, keepsEarlierBuilding: false };
  const continuesDemolition =
    moved.demolishing && (height === null || cause === "undo");
  const earlierHeights = moved.replacedHeights[cellIndex] ?? [];
  const restoredIndex =
    height === null ? -1 : earlierHeights.lastIndexOf(height);
  const restoredHeights = moved.replacedHeights.with(
    cellIndex,
    earlierHeights.slice(0, Math.max(restoredIndex, 0)),
  );
  if (before === null) {
    return {
      ...moved,
      puzzleState,
      editingLot,
      demolishing: continuesDemolition,
      replacedHeights: restoredHeights,
    };
  }
  const changesEarlierBuilding =
    moved.editingLot?.keepsEarlierBuilding === true;
  if (changesEarlierBuilding && restoredIndex !== -1) {
    return {
      ...moved,
      puzzleState,
      demolishing: continuesDemolition,
      replacedHeights: restoredHeights,
    };
  }
  const startsDemolition =
    changesEarlierBuilding && (height === null || cause === "undo");
  return {
    ...moved,
    puzzleState,
    editingLot,
    demolishing: continuesDemolition || startsDemolition,
    replacedHeights: changesEarlierBuilding
      ? moved.replacedHeights.with(cellIndex, [...earlierHeights, before])
      : moved.replacedHeights,
    retractionCount:
      moved.retractionCount +
      (changesEarlierBuilding && !continuesDemolition ? 1 : 0),
  };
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
    editingLot: null,
    demolishing: false,
    replacedHeights: puzzleState.heights.map(() => []),
    retractionCount: 0,
    undoCount: 0,
    restartCount: 0,
  };
}

/** 見ている行・列の外のマスを選んだら、見るのをやめる。 */
export function keepSkyscrapersViewpoint(
  size: number,
  viewpoint: SkyscrapersViewpoint | null,
  cellIndex: number,
): SkyscrapersViewpoint | null {
  return viewpoint !== null &&
    listSkyscrapersSightline(size, viewpoint).includes(cellIndex)
    ? viewpoint
    : null;
}

function moveSelection(
  session: SkyscrapersSession,
  cellIndex: number,
): SkyscrapersSession {
  return {
    ...moveToCell(session, cellIndex),
    selectedCellIndex: cellIndex,
    viewpoint: keepSkyscrapersViewpoint(
      session.problem.board.size,
      session.viewpoint,
      cellIndex,
    ),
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
    ...replaceCity(session, { cellIndex, puzzleState, cause: "input" }),
    history: [
      ...session.history,
      { puzzleState: session.puzzleState, cellIndex },
    ],
  };
  if (!isSkyscrapersSolved(board, puzzleState.heights)) {
    return changed;
  }
  return {
    ...changed,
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
    ...replaceCity(moveSelection(session, previous.cellIndex), {
      ...previous,
      cause: "undo",
    }),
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
  const { editingLot, puzzleState, demolishing } = session;
  const emptyCity = createEmptySkyscrapersCity(session.problem.board.size);
  const retracted = puzzleState.heights.some(
    (height, cellIndex) =>
      height !== null &&
      (cellIndex !== editingLot?.cellIndex || editingLot.keepsEarlierBuilding),
  );
  return {
    ...session,
    puzzleState: emptyCity,
    history: [],
    editingLot: null,
    demolishing: demolishing || retracted,
    replacedHeights: emptyCity.heights.map(() => []),
    retractionCount:
      session.retractionCount + (retracted && !demolishing ? 1 : 0),
    restartCount: session.restartCount + 1,
  };
}

export function getSkyscrapersSessionResult(
  session: SkyscrapersSession,
): SkyscrapersSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        retractionCount: session.retractionCount,
        undoCount: session.undoCount,
        restartCount: session.restartCount,
      };
}
