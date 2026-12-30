import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";
import {
  isNurikabeClueCell,
  type NurikabeInputMode,
} from "@/games/nurikabe/puzzle/transitions";
import {
  endNurikabeSessionStroke,
  extendNurikabeSessionStroke,
  type NurikabeSession,
  startNurikabeSessionStroke,
} from "@/games/nurikabe/session/session";
import type { PressButton } from "@/games/press-button";

export type NurikabeOperation =
  | {
      id: number;
      type: "painted";
      cell: NurikabeCell;
      lastCellIndex: number;
      cellCount: number;
    }
  | { id: number; type: "rejected"; cellIndex: number };

type OperatedSession = {
  session: NurikabeSession;
  operation: NurikabeOperation | null;
};

function countChangedCells(
  before: NurikabeSession,
  after: NurikabeSession,
): number {
  return after.puzzleState.cells.filter(
    (cell, cellIndex) => cell !== before.puzzleState.cells[cellIndex],
  ).length;
}

function paintCells(
  before: NurikabeSession,
  cellIndices: readonly number[],
  operationId: number,
  paint: (session: NurikabeSession, cellIndex: number) => NurikabeSession,
): OperatedSession {
  let session = before;
  let lastPaintedCell: number | null = null;
  for (const cellIndex of cellIndices) {
    const next = paint(session, cellIndex);
    if (next.puzzleState !== session.puzzleState) {
      lastPaintedCell = cellIndex;
    }
    session = next;
  }
  if (lastPaintedCell === null) {
    return { session, operation: null };
  }
  return {
    session,
    operation: {
      id: operationId,
      type: "painted",
      cell: session.puzzleState.cells[lastPaintedCell] ?? "blank",
      lastCellIndex: lastPaintedCell,
      cellCount: countChangedCells(before, session),
    },
  };
}

export function operateNurikabeStrokeStart(
  session: NurikabeSession,
  cellIndex: number,
  button: PressButton,
  operatedAt: number,
  operationId: number,
  inputMode: NurikabeInputMode,
): OperatedSession {
  if (isNurikabeClueCell(session.problem, cellIndex)) {
    return {
      session,
      operation: { id: operationId, type: "rejected", cellIndex },
    };
  }
  return paintCells(session, [cellIndex], operationId, (current, cell) =>
    startNurikabeSessionStroke(current, cell, button, operatedAt, inputMode),
  );
}

export function operateNurikabeStrokeExtension(
  session: NurikabeSession,
  enteredCellIndices: readonly number[],
  operatedAt: number,
  operationId: number,
): OperatedSession {
  return paintCells(session, enteredCellIndices, operationId, (current, cell) =>
    extendNurikabeSessionStroke(current, cell, operatedAt),
  );
}

export function operateNurikabeStrokeEnd(
  session: NurikabeSession,
  operatedAt: number,
  operationId: number,
): OperatedSession {
  return paintCells(
    session,
    session.stroke === null ? [] : [session.stroke.cellIndex],
    operationId,
    (current) => endNurikabeSessionStroke(current, operatedAt),
  );
}
