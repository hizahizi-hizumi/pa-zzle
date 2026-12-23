import {
  assertFleetPuzzleProblem,
  type FleetPuzzleProblem,
} from "@/games/fleet-puzzle/problem/problem";
import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
} from "@/games/fleet-puzzle/puzzle/board";
import { isFleetPuzzleSolved } from "@/games/fleet-puzzle/puzzle/rules";
import { listFleetPuzzleConnectedShipCells } from "@/games/fleet-puzzle/puzzle/ships";
import {
  type FleetPuzzleStroke,
  fillFleetPuzzleLineWater,
  paintFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** 解けた盤面にした最後の船のマスと、その時刻。 */
type FleetPuzzlePendingClear = { cellIndex: number; solvedAt: number };

/**
 * 置くと決めた船を後で消したことを数えるための番号。続けてつながった船は、何回に分けて置いても同じ番号にする。
 * 一度消した船の残りに足した船は、決め直したものなので別の番号にする。待ったと盤面を戻すでは元に戻さない。
 */
type FleetPuzzleDecidedShips = {
  /** 置いた後でほかの所を操作した船の番号。`puzzleState` と同じ並び。 */
  decidedShipIds: readonly (number | null)[];
  nextShipId: number;
  retractedShipIds: readonly number[];
  /** 続けて触っているマス。ここだけを変える間は、置くか消すかをまだ決めていないとみなす。 */
  editingCellIndices: readonly number[];
};

export type FleetPuzzleSession = GameSession<
  FleetPuzzleProblem,
  FleetPuzzleMarks
> &
  FleetPuzzleDecidedShips & {
    inputCount: number;
    restartCount: number;
    undoCount: number;
    history: readonly FleetPuzzleMarks[];
    /**
     * 1マスを船にして盤面が解けても、海へ進める途中で船を通っただけかもしれないので、ここに残してクリアを待つ。
     * 続けて同じマスを海にするか、待った・盤面を戻すで船を戻せば取り消す。
     * ほかのマスか数字を押すか、`confirmFleetPuzzleSessionClear` を呼べばクリアにする。
     */
    pendingClear: FleetPuzzlePendingClear | null;
  };

export type FleetPuzzleSessionResult = {
  elapsedMs: number;
  retractedShipCount: number;
  restartCount: number;
  undoCount: number;
  inputCount: number;
};

export function createFleetPuzzleSession(
  problem: FleetPuzzleProblem,
  startedAt: number,
): FleetPuzzleSession {
  assertFleetPuzzleProblem(problem);
  const puzzleState = createInitialFleetPuzzleMarks(problem.board);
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
    pendingClear: null,
    decidedShipIds: puzzleState.map(() => null),
    nextShipId: 0,
    retractedShipIds: [],
    editingCellIndices: [],
  };
}

function listRetractedShipIds({
  decidedShipIds,
  puzzleState,
  retractedShipIds,
}: FleetPuzzleSession): number[] {
  const missingShipIds = decidedShipIds
    .filter((_, cellIndex) => puzzleState[cellIndex] !== "ship")
    .filter((shipId) => shipId !== null);
  return [...new Set([...retractedShipIds, ...missingShipIds])];
}

/** 今の盤面の船を、置くと決めたものとして番号を付ける。前に決めた船が消えていれば、消した船に入れる。 */
function decideShips(session: FleetPuzzleSession): FleetPuzzleSession {
  const { problem, puzzleState, nextShipId } = session;
  const { size, givens } = problem.board;
  const retractedShipIds = listRetractedShipIds(session);
  const decidedShipIds = session.decidedShipIds.map((shipId, cellIndex) =>
    puzzleState[cellIndex] === "ship" ? shipId : null,
  );
  for (const [cellIndex, mark] of puzzleState.entries()) {
    if (
      mark !== "ship" ||
      givens[cellIndex] !== null ||
      decidedShipIds[cellIndex] !== null
    ) {
      continue;
    }
    const connected = listFleetPuzzleConnectedShipCells(
      size,
      puzzleState,
      cellIndex,
    );
    const joinedShipIds = connected
      .map((connectedIndex) => decidedShipIds[connectedIndex] ?? null)
      .filter((shipId) => shipId !== null)
      .filter((shipId) => !retractedShipIds.includes(shipId));
    const shipId = joinedShipIds[0] ?? nextShipId;
    decidedShipIds[cellIndex] = shipId;
    for (const connectedIndex of connected) {
      const connectedShipId = decidedShipIds[connectedIndex] ?? null;
      if (connectedShipId !== null && joinedShipIds.includes(connectedShipId)) {
        decidedShipIds[connectedIndex] = shipId;
      }
    }
  }
  return {
    ...session,
    decidedShipIds,
    retractedShipIds,
    nextShipId: decidedShipIds.includes(nextShipId)
      ? nextShipId + 1
      : nextShipId,
  };
}

function clearSession(
  session: FleetPuzzleSession,
  clearedAt: number,
): FleetPuzzleSession {
  return {
    ...decideShips(session),
    status: "cleared",
    clearedAt,
    pendingClear: null,
  };
}

export function confirmFleetPuzzleSessionClear(
  session: FleetPuzzleSession,
): FleetPuzzleSession {
  return session.pendingClear === null
    ? session
    : clearSession(session, session.pendingClear.solvedAt);
}

function recordInput(
  session: FleetPuzzleSession,
  marks: FleetPuzzleMarks,
): FleetPuzzleSession {
  const changedCells = marks.flatMap((mark, cellIndex) =>
    mark === session.puzzleState[cellIndex] ? [] : [cellIndex],
  );
  const continuesEditing = changedCells.every((cellIndex) =>
    session.editingCellIndices.includes(cellIndex),
  );
  return {
    ...(continuesEditing
      ? session
      : { ...decideShips(session), editingCellIndices: changedCells }),
    puzzleState: marks,
    inputCount: session.inputCount + 1,
    history: [...session.history, session.puzzleState],
    pendingClear: null,
  };
}

export function paintFleetPuzzleSessionStroke(
  session: FleetPuzzleSession,
  stroke: FleetPuzzleStroke,
  operatedAt: number,
): FleetPuzzleSession {
  if (session.status !== "playing") {
    return session;
  }
  const [startIndex] = stroke.cellIndices;
  if (
    session.pendingClear !== null &&
    session.pendingClear.cellIndex !== startIndex
  ) {
    return confirmFleetPuzzleSessionClear(session);
  }

  const { board } = session.problem;
  const marks = paintFleetPuzzleStroke(board, session.puzzleState, stroke);
  if (marks === session.puzzleState) {
    return session;
  }

  const next = recordInput(session, marks);
  if (startIndex === undefined || !isFleetPuzzleSolved(board, marks)) {
    return next;
  }
  // 1マスを押して船にしただけなら、続けて押して海へ進める途中かもしれない。
  return stroke.firstNeighborIndex === null && marks[startIndex] === "ship"
    ? {
        ...next,
        pendingClear: { cellIndex: startIndex, solvedAt: operatedAt },
      }
    : clearSession(next, operatedAt);
}

export function fillFleetPuzzleSessionLineWater(
  session: FleetPuzzleSession,
  line: FleetPuzzleLine,
): FleetPuzzleSession {
  if (session.status !== "playing") {
    return session;
  }
  if (session.pendingClear !== null) {
    return confirmFleetPuzzleSessionClear(session);
  }

  const marks = fillFleetPuzzleLineWater(
    session.problem.board,
    session.puzzleState,
    line,
  );
  return marks === session.puzzleState ? session : recordInput(session, marks);
}

export function canUndoFleetPuzzleSession(
  session: FleetPuzzleSession,
): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function undoFleetPuzzleSession(
  session: FleetPuzzleSession,
  operatedAt: number,
): FleetPuzzleSession {
  const previous = session.history.at(-1);
  if (previous === undefined || !canUndoFleetPuzzleSession(session)) {
    return session;
  }

  const next: FleetPuzzleSession = {
    ...session,
    puzzleState: previous,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
    pendingClear: null,
  };
  // 解けた盤面の船を海へ進めた後の待ったでは、押し進める途中ではなく、解けた盤面を選んで戻している。
  return isFleetPuzzleSolved(session.problem.board, previous)
    ? clearSession(next, operatedAt)
    : next;
}

export function canRestartFleetPuzzleSession(
  session: FleetPuzzleSession,
): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.some(
      (mark, cellIndex) =>
        mark !== null && session.problem.board.givens[cellIndex] === null,
    )
  );
}

export function restartFleetPuzzleSession(
  session: FleetPuzzleSession,
): FleetPuzzleSession {
  return canRestartFleetPuzzleSession(session)
    ? decideShips({
        ...decideShips(session),
        puzzleState: createInitialFleetPuzzleMarks(session.problem.board),
        history: [],
        restartCount: session.restartCount + 1,
        pendingClear: null,
        editingCellIndices: [],
      })
    : session;
}

/** 置いてほかの所を操作した後に消した船の数。1隻は、何回に分けて消しても1回と数える。 */
export function getFleetPuzzleSessionRetractedShipCount(
  session: FleetPuzzleSession,
): number {
  return listRetractedShipIds(session).length;
}

export function getFleetPuzzleSessionResult(
  session: FleetPuzzleSession,
): FleetPuzzleSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        retractedShipCount: getFleetPuzzleSessionRetractedShipCount(session),
        restartCount: session.restartCount,
        undoCount: session.undoCount,
        inputCount: session.inputCount,
      };
}
