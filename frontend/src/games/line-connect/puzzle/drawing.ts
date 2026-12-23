import {
  areLineConnectCellsAdjacent,
  findLineConnectTerminalLine,
  getLineConnectNeighborCell,
  type LineConnectBoard,
  type LineConnectDirection,
} from "@/games/line-connect/puzzle/board";
import {
  createInitialLineConnectLines,
  getLineConnectGoalCell,
  haveSameLineConnectLines,
  isLineConnectPathConnected,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import {
  drawLineConnectGrip,
  getLineConnectGripHead,
  gripLineConnectCell,
  type LineConnectGrip,
  type LineConnectStep,
  type LineConnectStepRejection,
  type LineConnectTrace,
  type LineConnectTraceStep,
  stepLineConnectGrip,
  traceLineConnectGrip,
} from "@/games/line-connect/puzzle/transitions";

/** 押してから離すまでの、まだ確定していないなぞり。 */
export type LineConnectStroke = LineConnectGrip & {
  anchor: readonly number[];
};

export type LineConnectDrawing = {
  /** 確定した線。なぞっている間は、なぞる前のまま変えない。 */
  lines: LineConnectLines;
  stroke: LineConnectStroke | null;
  /** 選んでいる線の、次に延ばす所。 */
  selection: LineConnectGrip | null;
};

export type LineConnectBlockedStep = {
  /** 盤面の外へ進もうとしたときは `null`。 */
  cell: number | null;
  reason: LineConnectStepRejection;
};

export type LineConnectDrawingChange = {
  drawing: LineConnectDrawing;
  blockedStep: LineConnectBlockedStep | null;
};

export function createLineConnectDrawing(
  board: LineConnectBoard,
): LineConnectDrawing {
  return {
    lines: createInitialLineConnectLines(board),
    stroke: null,
    selection: null,
  };
}

/** なぞっている間の切断を仮の姿で映した、いま見せる線。 */
export function getLineConnectShownLines(
  board: LineConnectBoard,
  { lines, stroke }: LineConnectDrawing,
): LineConnectLines {
  return stroke === null
    ? lines
    : drawLineConnectGrip(board, lines, stroke, stroke.anchor);
}

export function getLineConnectHeldGrip({
  stroke,
  selection,
}: LineConnectDrawing): LineConnectGrip | null {
  return stroke ?? selection;
}

function commitStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): LineConnectDrawing {
  const { lines, stroke } = drawing;
  if (stroke === null) {
    return drawing;
  }
  const { line, path } = stroke;
  const drawn = getLineConnectShownLines(board, drawing);
  return {
    lines: haveSameLineConnectLines(drawn, lines) ? lines : drawn,
    stroke: null,
    selection: isLineConnectPathConnected(board, line, path)
      ? null
      : { line, path },
  };
}

function applyStep(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  stroke: LineConnectStroke,
  cell: number,
  step: LineConnectStep | LineConnectTrace,
): LineConnectDrawingChange {
  switch (step.kind) {
    case "unchanged":
      return { drawing, blockedStep: null };
    case "rejected":
      return { drawing, blockedStep: { cell, reason: step.reason } };
    case "extended":
    case "retracted":
    case "connected": {
      const stroking = { ...drawing, stroke: { ...stroke, path: step.path } };
      return {
        // 相手の丸に入ったら、離すのを待たずにそのなぞりを終える。
        drawing:
          step.kind === "connected" ? commitStroke(board, stroking) : stroking,
        blockedStep: null,
      };
    }
  }
}

function toStroke(grip: LineConnectGrip): LineConnectStroke {
  return { ...grip, anchor: grip.path };
}

/** そのマスを押すと、選んでいる線がそこへ1マス延びるか。線や丸のマスは、延ばさずに選び直す。 */
export function canLineConnectSelectionReach(
  board: LineConnectBoard,
  { lines, selection }: LineConnectDrawing,
  cell: number,
): boolean {
  if (
    selection === null ||
    !areLineConnectCellsAdjacent(board, getLineConnectGripHead(selection), cell)
  ) {
    return false;
  }
  return (
    cell === getLineConnectGoalCell(board, selection.line, selection.path) ||
    (findLineConnectTerminalLine(board, cell) === null &&
      !lines.some((path) => path.includes(cell)))
  );
}

export function beginLineConnectStroke(
  board: LineConnectBoard,
  current: LineConnectDrawing,
  cell: number,
): LineConnectDrawing {
  const drawing = cancelLineConnectStroke(current);
  const { lines, selection } = drawing;
  if (
    selection !== null &&
    canLineConnectSelectionReach(board, drawing, cell)
  ) {
    const stroke = toStroke(selection);
    return applyStep(
      board,
      drawing,
      stroke,
      cell,
      stepLineConnectGrip(board, stroke, cell),
    ).drawing;
  }
  const grip = gripLineConnectCell(board, lines, cell);
  return grip === null ? drawing : { ...drawing, stroke: toStroke(grip) };
}

export function traceLineConnectStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  step: LineConnectTraceStep,
): LineConnectDrawingChange {
  const { stroke } = drawing;
  return stroke === null
    ? { drawing, blockedStep: null }
    : applyStep(
        board,
        drawing,
        stroke,
        step.to,
        traceLineConnectGrip(board, stroke, step),
      );
}

export function endLineConnectStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): LineConnectDrawing {
  return commitStroke(board, drawing);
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
  const { selection } = current;
  if (selection === null) {
    return { drawing: current, blockedStep: null };
  }
  const cell = getLineConnectNeighborCell(
    board,
    getLineConnectGripHead(selection),
    direction,
  );
  if (cell === null) {
    return {
      drawing: current,
      blockedStep: { cell: null, reason: "outside-board" },
    };
  }
  const stroke = toStroke(selection);
  const step = stepLineConnectGrip(board, stroke, cell);
  if (step.kind === "rejected") {
    return { drawing: current, blockedStep: { cell, reason: step.reason } };
  }
  const { drawing } = applyStep(
    board,
    cancelLineConnectStroke(current),
    stroke,
    cell,
    step,
  );
  return { drawing: commitStroke(board, drawing), blockedStep: null };
}

export function releaseLineConnectSelection(
  drawing: LineConnectDrawing,
): LineConnectDrawing {
  return drawing.selection === null ? drawing : { ...drawing, selection: null };
}

/** 盤面を `lines` に置き換える。選んでいた線は、置き換えた後の先端を選び直す。 */
export function replaceLineConnectLines(
  board: LineConnectBoard,
  { selection }: LineConnectDrawing,
  lines: LineConnectLines,
): LineConnectDrawing {
  return {
    lines,
    stroke: null,
    selection: selection === null ? null : regripLine(board, lines, selection),
  };
}

function regripLine(
  board: LineConnectBoard,
  lines: LineConnectLines,
  { line, path }: LineConnectGrip,
): LineConnectGrip | null {
  const drawn = lines[line]!;
  if (isLineConnectPathConnected(board, line, drawn)) {
    return null;
  }
  return { line, path: drawn.length > 0 ? drawn : path.slice(0, 1) };
}
