import type { BoardTraceStep } from "@/games/board-finger-trace";
import {
  areLineConnectCellsAdjacent,
  getLineConnectNeighborCell,
  type LineConnectBoard,
  type LineConnectDirection,
} from "@/games/line-connect/puzzle/board";
import {
  createInitialLineConnectLines,
  findLineConnectRoute,
  haveSameLineConnectCells,
  haveSameLineConnectLines,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import {
  connectLineConnectRoute,
  drawLineConnectGrip,
  findLineConnectLineAt,
  getLineConnectGripHead,
  gripLineConnectCell,
  type LineConnectGrip,
  type LineConnectStepRejection,
  type LineConnectTrace,
  stepLineConnectGrip,
  traceLineConnectGrip,
} from "@/games/line-connect/puzzle/transitions";

/** 押してから離すまでの、まだ確定していないなぞり。 */
type LineConnectStroke = {
  startCell: number;
  /** 握った所から動いた線。動いていないか、握った所へ戻ったときは `null`。 */
  moved: LineConnectGrip | null;
  /** 押した所から指が別のマスへ動いたか。握った所へ戻っても、押しただけの操作とは区別する。 */
  dragged: boolean;
};

export type LineConnectDrawing = {
  /** 確定した線。なぞっている間は、なぞる前のまま変えない。 */
  lines: LineConnectLines;
  stroke: LineConnectStroke | null;
  /** 選んでいる丸か線のマス。次にここから延ばす。 */
  selectedCell: number | null;
  /** つながった線を最後に分けた所。指を離した後の続きも、分けた側へ戻してつなげるように残す。 */
  split?: { line: number; cell: number };
};

export type LineConnectBlockedStep = {
  /** 盤面の外へ進もうとしたときは `null`。 */
  cell: number | null;
  reason: LineConnectStepRejection | "nothing-selected";
};

export type LineConnectDrawingChange = {
  drawing: LineConnectDrawing;
  blockedStep: LineConnectBlockedStep | null;
};

export type LineConnectHeldHead = { line: number; cell: number };

export function createLineConnectDrawing(
  board: LineConnectBoard,
): LineConnectDrawing {
  return {
    lines: createInitialLineConnectLines(board),
    stroke: null,
    selectedCell: null,
  };
}

/** なぞっている間の切断を仮の姿で映した、いま見せる線。 */
export function getLineConnectShownLines(
  board: LineConnectBoard,
  { lines, stroke }: LineConnectDrawing,
): LineConnectLines {
  return stroke?.moved
    ? drawLineConnectGrip(board, lines, stroke.moved)
    : lines;
}

/** なぞっているか選んでいる線の、いまの先端。 */
export function findLineConnectHeldHead(
  board: LineConnectBoard,
  { lines, stroke, selectedCell }: LineConnectDrawing,
): LineConnectHeldHead | null {
  if (stroke?.moved) {
    return {
      line: stroke.moved.line,
      cell: getLineConnectGripHead(stroke.moved),
    };
  }
  const cell = stroke?.startCell ?? selectedCell;
  const line = cell === null ? null : findLineConnectLineAt(board, lines, cell);
  return cell === null || line === null ? null : { line, cell };
}

/** なぞっている線がつながる、同じ組のもう一方の側の先端。押しただけでつながらないよう、線が動くまでは無い。 */
export function findLineConnectStrokeGoal({
  stroke,
}: LineConnectDrawing): number | null {
  return stroke?.moved?.otherPath.at(-1) ?? null;
}

function commitLines(
  { lines }: LineConnectDrawing,
  drawn: LineConnectLines,
  selectedCell: number | null,
): LineConnectDrawing {
  return {
    lines: haveSameLineConnectLines(drawn, lines) ? lines : drawn,
    stroke: null,
    selectedCell,
  };
}

function gripStart(
  board: LineConnectBoard,
  { lines, split }: LineConnectDrawing,
  { startCell }: LineConnectStroke,
  toward: number,
): LineConnectGrip | null {
  const grip = gripLineConnectCell(board, lines, startCell, toward);
  return grip !== null && grip.splitCell === null && split?.line === grip.line
    ? { ...grip, splitCell: split.cell }
    : grip;
}

function advanceStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  stroke: LineConnectStroke,
  toward: number,
  advance: (grip: LineConnectGrip) => LineConnectTrace,
): LineConnectDrawingChange {
  const { lines } = drawing;
  const grip = stroke.moved ?? gripStart(board, drawing, stroke, toward);
  if (grip === null) {
    return { drawing, blockedStep: null };
  }
  const draggedDrawing = stroke.dragged
    ? drawing
    : { ...drawing, stroke: { ...stroke, dragged: true } };
  const step = advance(grip);
  switch (step.kind) {
    case "unchanged":
      return { drawing: draggedDrawing, blockedStep: null };
    case "rejected":
      return {
        drawing: draggedDrawing,
        blockedStep: { cell: toward, reason: step.reason },
      };
    case "connected":
      return {
        // つながったら、離すのを待たずにそのなぞりを終える。
        drawing: commitLines(
          drawing,
          connectLineConnectRoute(board, lines, grip.line, step.route),
          null,
        ),
        blockedStep: null,
      };
    case "extended":
    case "retracted":
      return {
        drawing: {
          ...drawing,
          stroke: {
            ...stroke,
            moved: haveSameLineConnectCells(step.path, grip.gripped)
              ? null
              : { ...grip, path: step.path },
            dragged: true,
          },
        },
        blockedStep: null,
      };
  }
}

/** そのマスを押すと、選んでいる線がそこへ1マス延びるか。 */
export function canLineConnectSelectionReach(
  board: LineConnectBoard,
  { lines, selectedCell }: LineConnectDrawing,
  cell: number,
): boolean {
  return (
    selectedCell !== null &&
    areLineConnectCellsAdjacent(board, selectedCell, cell) &&
    findLineConnectLineAt(board, lines, cell) === null
  );
}

export function beginLineConnectStroke(
  board: LineConnectBoard,
  current: LineConnectDrawing,
  cell: number,
): LineConnectDrawingChange {
  const drawing = cancelLineConnectStroke(current);
  const { lines, selectedCell } = drawing;
  if (findLineConnectLineAt(board, lines, cell) !== null) {
    return {
      drawing: {
        ...drawing,
        stroke: { startCell: cell, moved: null, dragged: false },
      },
      blockedStep: null,
    };
  }
  if (selectedCell === null) {
    return { drawing, blockedStep: { cell, reason: "nothing-selected" } };
  }
  return canLineConnectSelectionReach(board, drawing, cell)
    ? advanceSelection(board, drawing, selectedCell, cell)
    : { drawing, blockedStep: { cell, reason: "not-adjacent" } };
}

function advanceSelection(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  selectedCell: number,
  cell: number,
): LineConnectDrawingChange {
  return advanceStroke(
    board,
    drawing,
    { startCell: selectedCell, moved: null, dragged: false },
    cell,
    (grip) => stepLineConnectGrip(board, grip, cell),
  );
}

export function traceLineConnectStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  step: BoardTraceStep,
): LineConnectDrawingChange {
  const { stroke } = drawing;
  return stroke === null
    ? { drawing, blockedStep: null }
    : advanceStroke(board, drawing, stroke, step.to, (grip) =>
        traceLineConnectGrip(board, grip, step),
      );
}

/** 握った側の線の先端。引いていなければ丸。 */
function findSideTip(
  { pairs }: LineConnectBoard,
  lines: LineConnectLines,
  { line, side }: Pick<LineConnectGrip, "line" | "side">,
): number {
  return lines[line]![side].at(-1) ?? pairs[line]![side];
}

/**
 * 選んだ先端の隣にある、同じ組のもう一方の先端を押しただけで離したときの、つながった姿。
 * 押したときにつなぐと、そこから引き始められないので、離してから決める。
 */
function joinPressedSide(
  board: LineConnectBoard,
  { lines, stroke, selectedCell }: LineConnectDrawing,
): LineConnectDrawing | null {
  if (stroke === null || stroke.dragged || selectedCell === null) {
    return null;
  }
  const { startCell } = stroke;
  const grip = gripLineConnectCell(board, lines, selectedCell, startCell);
  if (
    grip === null ||
    findLineConnectRoute(board, lines, grip.line) !== null ||
    selectedCell !== findSideTip(board, lines, grip) ||
    startCell !== grip.otherPath.at(-1) ||
    !areLineConnectCellsAdjacent(board, selectedCell, startCell)
  ) {
    return null;
  }
  return advanceSelection(
    board,
    { lines, stroke: null, selectedCell },
    selectedCell,
    startCell,
  ).drawing;
}

export function endLineConnectStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): LineConnectDrawing {
  if (drawing.stroke === null) {
    return drawing;
  }
  const { moved } = drawing.stroke;
  const split =
    moved === null || moved.splitCell === null
      ? drawing.split
      : { line: moved.line, cell: moved.splitCell };
  return (
    joinPressedSide(board, drawing) ?? {
      ...commitLines(
        drawing,
        getLineConnectShownLines(board, drawing),
        findLineConnectHeldHead(board, drawing)?.cell ?? null,
      ),
      ...(split === undefined ? {} : { split }),
    }
  );
}

export function cancelLineConnectStroke(
  drawing: LineConnectDrawing,
): LineConnectDrawing {
  return drawing.stroke === null ? drawing : { ...drawing, stroke: null };
}

/** 選んでいる線を、その向きへ1マス進める。来た向きなら1マス戻す。 */
export function moveLineConnectSelection(
  board: LineConnectBoard,
  current: LineConnectDrawing,
  direction: LineConnectDirection,
): LineConnectDrawingChange {
  const { selectedCell } = current;
  if (selectedCell === null) {
    return { drawing: current, blockedStep: null };
  }
  const cell = getLineConnectNeighborCell(board, selectedCell, direction);
  if (cell === null) {
    return {
      drawing: current,
      blockedStep: { cell: null, reason: "outside-board" },
    };
  }
  const { drawing, blockedStep } = advanceSelection(
    board,
    cancelLineConnectStroke(current),
    selectedCell,
    cell,
  );
  return blockedStep === null
    ? { drawing: endLineConnectStroke(board, drawing), blockedStep }
    : { drawing: current, blockedStep };
}

export function releaseLineConnectSelection(
  drawing: LineConnectDrawing,
): LineConnectDrawing {
  return drawing.selectedCell === null
    ? drawing
    : { ...drawing, selectedCell: null };
}

/** 盤面を `lines` に置き換える。選んでいた線は、同じ丸の側の先端を選び直す。 */
export function replaceLineConnectLines(
  board: LineConnectBoard,
  current: LineConnectDrawing,
  lines: LineConnectLines,
): LineConnectDrawing {
  return {
    lines,
    stroke: null,
    selectedCell: findReselectedCell(board, current, lines),
  };
}

function findReselectedCell(
  board: LineConnectBoard,
  current: LineConnectDrawing,
  lines: LineConnectLines,
): number | null {
  const grip =
    current.selectedCell === null
      ? null
      : gripLineConnectCell(board, current.lines, current.selectedCell, null);
  if (grip === null || findLineConnectRoute(board, lines, grip.line) !== null) {
    return null;
  }
  return findSideTip(board, lines, grip);
}
