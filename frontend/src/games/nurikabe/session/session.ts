import {
  assertNurikabeProblem,
  type NurikabeProblem,
} from "@/games/nurikabe/problem/problem";
import {
  createInitialNurikabeBoard,
  isSameNurikabeBoard,
  type NurikabeBoard,
  type NurikabeCell,
} from "@/games/nurikabe/puzzle/board";
import {
  findNurikabeClosedIslandClueCells,
  findNurikabeRuleViolations,
  isNurikabeSolved,
  listNurikabeViolatingCells,
} from "@/games/nurikabe/puzzle/rules";
import {
  endNurikabeStroke,
  extendNurikabeStroke,
  isNurikabeClueCell,
  type NurikabeInputMode,
  type NurikabeStroke,
  paintNurikabeCell,
  startNurikabeStroke,
} from "@/games/nurikabe/puzzle/transitions";
import type { PressButton } from "@/games/press-button";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export const NURIKABE_NOTICE_DELAY_MS = 500;

/** ほかのマスを触る前に直した分を、消した壁に数えず、待ったの対象にも残さないよう、同じマスを押し始める前の状態を残す。 */
type NurikabeLastTouchedCell = {
  cellIndex: number;
  cellBeforeTouched: NurikabeCell;
  /** 塗ったばかりの壁による状態の知らせを、この時刻まで控える。 */
  noticeHeldUntil: number | null;
  /** 続けて押した分をまとめて取り消せるよう、押し始める前の盤面を待ったの対象に入れたかを残す。 */
  undoable: boolean;
};

type NurikabeSessionStroke = NurikabeStroke & {
  /** 盤面を変えずに終わるなぞりを、操作の数にも待ったの対象にも入れない。 */
  counted: boolean;
  undoable: boolean;
  dragged: boolean;
};

export type NurikabeSession = GameSession<NurikabeProblem, NurikabeBoard> & {
  stroke: NurikabeSessionStroke | null;
  strokeCount: number;
  restartCount: number;
  undoCount: number;
  /** 待ったで戻る盤面を、古い順に持つ。 */
  history: readonly NurikabeBoard[];
  /** 続けて押している途中の `lastTouchedCell` のマスを含まない。 */
  settledSeaErasureCount: number;
  lastTouchedCell: NurikabeLastTouchedCell | null;
  /** `history` のうち、ほかのマスを触って塗ったと決まった手の数。これより後の手を待ったで取り消して消える壁は、消した壁に数えない。 */
  settledStepCount: number;
};

export type NurikabeSessionResult = {
  elapsedMs: number;
  seaErasureCount: number;
  restartCount: number;
  undoCount: number;
  strokeCount: number;
};

export type NurikabeCellView = {
  cell: NurikabeCell;
  clue: number | null;
  violating: boolean;
  closesIsland: boolean;
};

function countErasedSea(before: NurikabeBoard, after: NurikabeBoard): number {
  return before.cells.filter(
    (cell, cellIndex) => cell === "sea" && after.cells[cellIndex] !== "sea",
  ).length;
}

function isLastTouchedCellErased(
  board: NurikabeBoard,
  lastTouchedCell: NurikabeLastTouchedCell | null,
): boolean {
  return (
    lastTouchedCell?.cellBeforeTouched === "sea" &&
    board.cells[lastTouchedCell.cellIndex] !== "sea"
  );
}

function settleLastTouchedCell(session: NurikabeSession): NurikabeSession {
  return {
    ...session,
    settledSeaErasureCount: getNurikabeSessionSeaErasureCount(session),
    lastTouchedCell: null,
    settledStepCount: session.history.length,
  };
}

function clearIfSolved(
  session: NurikabeSession,
  operatedAt: number,
): NurikabeSession {
  if (!isNurikabeSolved(session.problem, session.puzzleState)) {
    return session;
  }
  return {
    ...settleLastTouchedCell(session),
    status: "cleared",
    clearedAt: operatedAt,
    stroke: null,
  };
}

type UndoableStep = Pick<NurikabeSession, "history" | "lastTouchedCell"> & {
  strokeUndoable: boolean;
};

/** 1回のなぞりと、続けて押した分は、それぞれ1回の待ったで取り消す。 */
function recordUndoableStep(
  session: NurikabeSession,
  stroke: NurikabeSessionStroke,
  board: NurikabeBoard,
): UndoableStep {
  const { history, lastTouchedCell } = session;
  if (stroke.undoable) {
    return { history, lastTouchedCell, strokeUndoable: true };
  }
  const boardBeforeStep = history.at(-1);
  if (lastTouchedCell?.undoable && boardBeforeStep !== undefined) {
    // 続けて押して元の状態に戻ったら、取り消しても何も変わらない待ったを残さない。
    return isSameNurikabeBoard(board, boardBeforeStep)
      ? {
          history: history.slice(0, -1),
          lastTouchedCell: { ...lastTouchedCell, undoable: false },
          strokeUndoable: false,
        }
      : { history, lastTouchedCell, strokeUndoable: true };
  }
  return {
    history: [...history, session.puzzleState],
    lastTouchedCell: lastTouchedCell && { ...lastTouchedCell, undoable: true },
    strokeUndoable: true,
  };
}

function changeBoardByStroke(
  session: NurikabeSession,
  stroke: NurikabeSessionStroke,
  board: NurikabeBoard,
  operatedAt: number,
): NurikabeSession {
  if (board === session.puzzleState) {
    return { ...session, stroke };
  }
  const { history, lastTouchedCell, strokeUndoable } = recordUndoableStep(
    session,
    stroke,
    board,
  );
  return clearIfSolved(
    {
      ...session,
      puzzleState: board,
      stroke: { ...stroke, counted: true, undoable: strokeUndoable },
      strokeCount: session.strokeCount + (stroke.counted ? 0 : 1),
      history,
      lastTouchedCell,
    },
    operatedAt,
  );
}

export function createNurikabeSession(
  problem: NurikabeProblem,
  startedAt: number,
): NurikabeSession {
  assertNurikabeProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createInitialNurikabeBoard(problem),
    startedAt,
    clearedAt: null,
    stroke: null,
    strokeCount: 0,
    restartCount: 0,
    undoCount: 0,
    history: [],
    settledSeaErasureCount: 0,
    lastTouchedCell: null,
    settledStepCount: 0,
  };
}

export function startNurikabeSessionStroke(
  session: NurikabeSession,
  cellIndex: number,
  button: PressButton,
  operatedAt: number,
  inputMode: NurikabeInputMode = "sea",
): NurikabeSession {
  if (session.status !== "playing") {
    return session;
  }
  const started = startNurikabeStroke(
    session.problem,
    session.puzzleState,
    cellIndex,
    button,
    inputMode,
  );
  if (started === null) {
    return session;
  }

  const touchesSameCell = session.lastTouchedCell?.cellIndex === cellIndex;
  const paintsSea =
    started.board !== session.puzzleState &&
    started.board.cells[cellIndex] === "sea";
  const noticeHeldUntil = getNurikabeSessionNoticeHeldUntil(session);
  const pressesBeforeNotice =
    touchesSameCell && noticeHeldUntil !== null && operatedAt < noticeHeldUntil;
  const beforeStroke = touchesSameCell
    ? session
    : settleLastTouchedCell(session);
  return changeBoardByStroke(
    {
      ...beforeStroke,
      lastTouchedCell: {
        cellIndex,
        cellBeforeTouched:
          beforeStroke.lastTouchedCell?.cellBeforeTouched ??
          session.puzzleState.cells[cellIndex] ??
          "blank",
        // 押している間に知らせが出ないよう、塗ってすぐ押し直したときは待ち直す。
        noticeHeldUntil:
          paintsSea || pressesBeforeNotice
            ? operatedAt + NURIKABE_NOTICE_DELAY_MS
            : null,
        undoable: beforeStroke.lastTouchedCell?.undoable ?? false,
      },
    },
    { ...started.stroke, counted: false, undoable: false, dragged: false },
    started.board,
    operatedAt,
  );
}

/** 続けて押した後に同じマスからなぞったら、待った1回で押す前まで戻らないよう、なぞり始める前の盤面も待ったの対象にする。 */
function separateDragFromPresses(
  session: NurikabeSession,
  stroke: NurikabeSessionStroke,
): NurikabeSession {
  const boardBeforeStep = session.history.at(-1);
  if (stroke.dragged || !stroke.undoable || boardBeforeStep === undefined) {
    return session;
  }
  const boardBeforeDrag = paintNurikabeCell(
    session.problem,
    session.puzzleState,
    stroke.cellIndex,
    "blank",
  );
  return isSameNurikabeBoard(boardBeforeDrag, boardBeforeStep)
    ? session
    : { ...session, history: [...session.history, boardBeforeDrag] };
}

export function extendNurikabeSessionStroke(
  session: NurikabeSession,
  cellIndex: number,
  operatedAt: number,
): NurikabeSession {
  if (session.status !== "playing" || session.stroke === null) {
    return session;
  }
  // 押したマスの中で指が動いただけなら、まだなぞり始めていない。
  if (!session.stroke.dragged && cellIndex === session.stroke.cellIndex) {
    return session;
  }
  const { board, stroke } = extendNurikabeStroke(
    session.problem,
    session.puzzleState,
    session.stroke,
    cellIndex,
  );
  // 数字のマスは変えられないので、触ったことにしない。
  if (isNurikabeClueCell(session.problem, cellIndex)) {
    return stroke === session.stroke
      ? session
      : { ...session, stroke: { ...session.stroke, ...stroke } };
  }
  const settled = settleLastTouchedCell(
    separateDragFromPresses(session, session.stroke),
  );
  const extended = changeBoardByStroke(
    {
      ...settled,
      // 今のなぞりの1手は、まだ塗ったと決まっていない。
      settledStepCount:
        settled.history.length - (session.stroke.undoable ? 1 : 0),
    },
    { ...session.stroke, ...stroke, dragged: true },
    board,
    operatedAt,
  );
  if (extended.status !== "playing") {
    return extended;
  }
  // なぞりの中で塗ったマスへ戻ったときも、なぞる前の姿と比べる。
  const boardBeforeStroke =
    (extended.stroke?.undoable ? extended.history.at(-1) : undefined) ??
    session.puzzleState;
  const cellBeforeTouched = boardBeforeStroke.cells[cellIndex] ?? "blank";
  return {
    ...extended,
    lastTouchedCell: {
      cellIndex,
      cellBeforeTouched,
      noticeHeldUntil: null,
      undoable: cellBeforeTouched !== board.cells[cellIndex],
    },
  };
}

export function endNurikabeSessionStroke(
  session: NurikabeSession,
  operatedAt: number,
): NurikabeSession {
  const { stroke } = session;
  if (stroke === null) {
    return session;
  }
  const ended = changeBoardByStroke(
    session,
    stroke,
    endNurikabeStroke(session.problem, session.puzzleState, stroke),
    operatedAt,
  );
  return { ...ended, stroke: null };
}

/** 指を取られて終わったなぞりでは、離すまで待っていた塗り替えをしない。 */
export function cancelNurikabeSessionStroke(
  session: NurikabeSession,
): NurikabeSession {
  return session.stroke === null ? session : { ...session, stroke: null };
}

export function restartNurikabeSession(
  session: NurikabeSession,
): NurikabeSession {
  if (!canRestartNurikabeSession(session)) {
    return session;
  }

  const settled = settleLastTouchedCell(session);
  const initialBoard = createInitialNurikabeBoard(session.problem);
  return {
    ...settled,
    puzzleState: initialBoard,
    stroke: null,
    history: [],
    settledStepCount: 0,
    restartCount: session.restartCount + 1,
    settledSeaErasureCount:
      settled.settledSeaErasureCount +
      countErasedSea(session.puzzleState, initialBoard),
  };
}

export function canRestartNurikabeSession(session: NurikabeSession): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.cells.some((cell, cellIndex) =>
      session.problem.clues[cellIndex] === null ? cell !== "blank" : false,
    )
  );
}

export function undoNurikabeSession(session: NurikabeSession): NurikabeSession {
  if (session.status !== "playing") {
    return session;
  }

  const { puzzleState: board } = session;
  const previousBoard = session.history.at(-1);
  if (!previousBoard) {
    return session;
  }

  return {
    ...session,
    puzzleState: previousBoard,
    stroke: null,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
    settledSeaErasureCount:
      session.history.length > session.settledStepCount
        ? session.settledSeaErasureCount
        : // 取り消す操作で消した壁は、壁に戻るので数から外す。
          getNurikabeSessionSeaErasureCount(session) -
          countErasedSea(previousBoard, board) +
          countErasedSea(board, previousBoard),
    lastTouchedCell: null,
  };
}

export function canUndoNurikabeSession(session: NurikabeSession): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function getNurikabeSessionSeaErasureCount(
  session: NurikabeSession,
): number {
  return (
    session.settledSeaErasureCount +
    (isLastTouchedCellErased(session.puzzleState, session.lastTouchedCell)
      ? 1
      : 0)
  );
}

export function getNurikabeSessionResult(
  session: NurikabeSession,
): NurikabeSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    seaErasureCount: getNurikabeSessionSeaErasureCount(session),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    strokeCount: session.strokeCount,
  };
}

export function createNurikabeCellViews(
  problem: NurikabeProblem,
  board: NurikabeBoard,
): NurikabeCellView[] {
  return createCellViews(problem, board, board);
}

function createCellViews(
  problem: NurikabeProblem,
  board: NurikabeBoard,
  noticedBoard: NurikabeBoard,
): NurikabeCellView[] {
  const violatingCells = new Set(
    listNurikabeViolatingCells(
      noticedBoard.width,
      findNurikabeRuleViolations(problem, noticedBoard),
    ),
  );
  // 知らせを控えている間は、空白とみなした盤面で閉じていても、いま壁にした所で数が足りなくなった庭を含めない。
  const closedOnBoard = new Set(
    findNurikabeClosedIslandClueCells(problem, board),
  );
  const closedClueCells = new Set(
    findNurikabeClosedIslandClueCells(problem, noticedBoard).filter(
      (cellIndex) => closedOnBoard.has(cellIndex),
    ),
  );

  return board.cells.map(function createCellView(cell, cellIndex) {
    return {
      cell,
      clue: problem.clues[cellIndex] ?? null,
      violating: violatingCells.has(cellIndex),
      closesIsland: closedClueCells.has(cellIndex),
    };
  });
}

export function getNurikabeSessionNoticeHeldUntil(
  session: NurikabeSession,
): number | null {
  const { lastTouchedCell, puzzleState } = session;
  if (
    session.status !== "playing" ||
    lastTouchedCell === null ||
    puzzleState.cells[lastTouchedCell.cellIndex] !== "sea"
  ) {
    return null;
  }
  return lastTouchedCell.noticeHeldUntil;
}

export function getNurikabeSessionNoticedBoard(
  session: NurikabeSession,
  now: number,
): NurikabeBoard {
  const { puzzleState: board, lastTouchedCell } = session;
  const heldUntil = getNurikabeSessionNoticeHeldUntil(session);
  if (heldUntil === null || now >= heldUntil || lastTouchedCell === null) {
    return board;
  }
  // 押し間違えてすぐ消すかもしれない壁で知らせがちらつかないよう、空白とみなして知らせを求める。
  const cells = [...board.cells];
  cells[lastTouchedCell.cellIndex] = "blank";
  return { ...board, cells };
}

export function getNurikabeSessionCellViews(
  session: NurikabeSession,
  now: number,
): NurikabeCellView[] {
  return createCellViews(
    session.problem,
    session.puzzleState,
    getNurikabeSessionNoticedBoard(session, now),
  );
}
