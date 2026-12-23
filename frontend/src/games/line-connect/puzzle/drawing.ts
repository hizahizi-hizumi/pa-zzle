import type { BoardTraceStep } from "@/games/board-finger-trace";
import {
  cutLineConnectBastings,
  drawLineConnectBastingGrip,
  findLineConnectBastingAt,
  findLineConnectJoinedTail,
  findLineConnectOpenTip,
  gripLineConnectBasting,
  haveSameLineConnectBastings,
  type LineConnectBastingGrip,
  type LineConnectBastingStep,
  type LineConnectBastings,
  orientLineConnectBastingFrom,
  stepLineConnectBastingGrip,
} from "@/games/line-connect/puzzle/basting";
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
  findLineConnectOtherSideTail,
  getLineConnectRemainingOtherPath,
  gripLineConnectCell,
  type LineConnectGrip,
  type LineConnectStepRejection,
  type LineConnectTrace,
  moveLineConnectGrip,
  stepLineConnectGrip,
  traceLineConnectBastingGrip,
  traceLineConnectGrip,
} from "@/games/line-connect/puzzle/transitions";

/** 盤面に引いてある糸。 */
export type LineConnectThreads = {
  lines: LineConnectLines;
  bastings: LineConnectBastings;
};

type LineConnectThreadGrip = LineConnectGrip | LineConnectBastingGrip;

/** 押してから離すまでの、まだ確定していないなぞり。 */
type LineConnectStroke = {
  startCell: number;
  /** 握った所から動いた線かしつけ糸。動いていないか、握った所へ戻ったときは `null`。 */
  moved: LineConnectThreadGrip | null;
  /** 押した所から指が別のマスへ動いたか。握った所へ戻っても、押しただけの操作とは区別する。 */
  dragged: boolean;
};

/** 糸は確定したものだけを持ち、なぞっている間は、なぞる前のまま変えない。 */
export type LineConnectDrawing = LineConnectThreads & {
  stroke: LineConnectStroke | null;
  /** 選んでいる丸か線のマス、しつけ糸の端、しつけ糸を引き始める空いたマス。次にここから延ばす。 */
  selectedCell: number | null;
  /** つながった線を最後に分けた所。指を離した後の続きも、分けた側へ戻してつなげるように残す。 */
  split?: { line: number; cell: number };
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

/** しつけ糸の先端なら、`line` は `null`。 */
export type LineConnectHeldHead = {
  line: number | null;
  cell: number;
  /** なぞっている間の、先端までの道筋。先端の先に、仮につながったしつけ糸が続くことがある。 */
  path?: readonly number[];
};

export function createLineConnectDrawing(
  board: LineConnectBoard,
): LineConnectDrawing {
  return {
    lines: createInitialLineConnectLines(board),
    bastings: [],
    stroke: null,
    selectedCell: null,
  };
}

/** なぞっている糸に、触れた同じ組の線の残りか、端から入ったしつけ糸の残りを、仮につないだもの。離せばつながり、糸から離れれば切れる。 */
function findMovedGripWithTail({
  bastings,
  stroke,
}: LineConnectDrawing): LineConnectThreadGrip | null {
  const moved = stroke?.moved ?? null;
  if (moved === null) {
    return null;
  }
  const otherSideTail =
    moved.line === null ? [] : findLineConnectOtherSideTail(moved);
  const tail =
    otherSideTail.length > 0
      ? otherSideTail
      : findLineConnectJoinedTail(
          moved.line === null ? moved.others : bastings,
          moved.path,
        );
  return tail.length === 0
    ? moved
    : { ...moved, path: [...moved.path, ...tail] };
}

/** なぞっている間の切断を仮の姿で映した、いま見せる線。 */
export function getLineConnectShownLines(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): LineConnectLines {
  const { lines } = drawing;
  const moved = findMovedGripWithTail(drawing);
  return moved === null || moved.line === null
    ? lines
    : drawLineConnectGrip(board, lines, moved);
}

function cutBastingsByLines(
  bastings: LineConnectBastings,
  lines: LineConnectLines,
): LineConnectBastings {
  return cutLineConnectBastings(bastings, new Set(lines.flat(2)));
}

/** なぞっている間の切断を仮の姿で映した、いま見せるしつけ糸。 */
export function getLineConnectShownBastings(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): LineConnectBastings {
  const moved = findMovedGripWithTail(drawing);
  if (moved === null) {
    return drawing.bastings;
  }
  return moved.line === null
    ? drawLineConnectBastingGrip(moved)
    : cutBastingsByLines(
        drawing.bastings,
        getLineConnectShownLines(board, drawing),
      );
}

/** なぞっているか選んでいる糸の、いまの先端。 */
export function findLineConnectHeldHead(
  board: LineConnectBoard,
  { lines, stroke, selectedCell }: LineConnectDrawing,
): LineConnectHeldHead | null {
  if (stroke?.moved) {
    const { line, path } = stroke.moved;
    return { line, cell: path.at(-1)!, path };
  }
  const cell = stroke?.startCell ?? selectedCell;
  return cell === null
    ? null
    : { line: findLineConnectLineAt(board, lines, cell), cell };
}

/** なぞっているか選んでいる糸の、いま見せている端。しつけ糸に仮につながっている間は、指のいるマスより先の、しつけ糸の反対の端。 */
export function findLineConnectThreadEnd(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): Pick<LineConnectHeldHead, "line" | "cell"> | null {
  const moved = findMovedGripWithTail(drawing);
  return moved === null
    ? findLineConnectHeldHead(board, drawing)
    : { line: moved.line, cell: moved.path.at(-1)! };
}

/** なぞっている線がつながる、同じ組のもう一方の側の先端。押しただけでつながらないよう、線が動くまでは無い。 */
export function findLineConnectStrokeGoal({
  stroke,
}: LineConnectDrawing): number | null {
  const moved = stroke?.moved ?? null;
  return moved === null || moved.line === null
    ? null
    : (getLineConnectRemainingOtherPath(moved).at(-1) ?? null);
}

function commitThreads(
  current: LineConnectThreads,
  { lines, bastings }: LineConnectThreads,
  selectedCell: number | null,
): LineConnectDrawing {
  return {
    lines: haveSameLineConnectLines(lines, current.lines)
      ? current.lines
      : lines,
    bastings: haveSameLineConnectBastings(bastings, current.bastings)
      ? current.bastings
      : bastings,
    stroke: null,
    selectedCell,
  };
}

function gripStart(
  board: LineConnectBoard,
  { lines, bastings, split }: LineConnectDrawing,
  { startCell }: LineConnectStroke,
  toward: number,
): LineConnectThreadGrip {
  const grip = gripLineConnectCell(board, lines, startCell, toward);
  if (grip === null) {
    return gripLineConnectBasting(bastings, startCell, toward);
  }
  return grip.splitCell === null && split?.line === grip.line
    ? { ...grip, splitCell: split.cell }
    : grip;
}

/** 1マス進めた結果のうち、離すのを待たずになぞりを終えるもの。 */
function finishStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  grip: LineConnectThreadGrip,
  step: Extract<
    LineConnectTrace | LineConnectBastingStep,
    { kind: "connected" | "joined" }
  >,
): LineConnectDrawing {
  function commitLines(
    lines: LineConnectLines,
    selectedCell: number | null,
  ): LineConnectDrawing {
    const bastings = grip.line === null ? grip.others : drawing.bastings;
    return commitThreads(
      drawing,
      { lines, bastings: cutBastingsByLines(bastings, lines) },
      selectedCell,
    );
  }
  return step.kind === "joined"
    ? commitLines(
        drawLineConnectGrip(board, drawing.lines, step.tip),
        step.tip.path.at(-1)!,
      )
    : commitLines(
        connectLineConnectRoute(board, drawing.lines, step.line, step.route),
        null,
      );
}

function advanceStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  stroke: LineConnectStroke,
  toward: number,
  advance: (
    grip: LineConnectThreadGrip,
  ) => LineConnectTrace | LineConnectBastingStep,
): LineConnectDrawingChange {
  const grip = stroke.moved ?? gripStart(board, drawing, stroke, toward);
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
    case "joined":
      return {
        drawing: finishStroke(board, drawing, grip, step),
        blockedStep: null,
      };
    case "extended":
    case "retracted": {
      const moved = moveLineConnectGrip<LineConnectThreadGrip>(grip, step);
      return {
        drawing: {
          ...drawing,
          stroke: {
            ...stroke,
            moved: haveSameLineConnectCells(moved.path, moved.gripped)
              ? null
              : moved,
            dragged: true,
          },
        },
        blockedStep: null,
      };
    }
  }
}

/** そのマスを押すと、選んでいる先端がそこへ延びるか。しつけ糸へは、端のマスだけから入る。 */
export function canLineConnectSelectionReach(
  board: LineConnectBoard,
  { lines, bastings, selectedCell }: LineConnectDrawing,
  cell: number,
): boolean {
  if (
    selectedCell === null ||
    !areLineConnectCellsAdjacent(board, selectedCell, cell) ||
    findLineConnectLineAt(board, lines, cell) !== null
  ) {
    return false;
  }
  const basting = findLineConnectBastingAt(bastings, cell);
  return (
    basting === null ||
    (!basting.includes(selectedCell) &&
      orientLineConnectBastingFrom(bastings, cell) !== null)
  );
}

export function beginLineConnectStroke(
  current: LineConnectDrawing,
  cell: number,
): LineConnectDrawing {
  return {
    ...current,
    stroke: { startCell: cell, moved: null, dragged: false },
  };
}

function advanceSelection(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  selectedCell: number,
  cell: number,
): LineConnectDrawingChange {
  const { lines } = drawing;
  return advanceStroke(
    board,
    drawing,
    { startCell: selectedCell, moved: null, dragged: false },
    cell,
    (grip) =>
      grip.line === null
        ? stepLineConnectBastingGrip(board, lines, grip, cell)
        : stepLineConnectGrip(board, grip, cell),
  );
}

export function traceLineConnectStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  step: BoardTraceStep,
): LineConnectDrawingChange {
  const { lines, bastings, stroke } = drawing;
  return stroke === null
    ? { drawing, blockedStep: null }
    : advanceStroke(board, drawing, stroke, step.to, (grip) =>
        grip.line === null
          ? traceLineConnectBastingGrip(board, lines, grip, step)
          : traceLineConnectGrip(board, grip, step, bastings),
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
 * つながった線を途中で分けて延ばした先端なら、延ばした側の丸を押しても、分けたもう一方の側とつながる。
 * 押したときにつなぐと、そこから引き始められないので、離してから決める。
 */
function joinPressedSide(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  pressedCell: number,
): LineConnectDrawing | null {
  const { lines, selectedCell, split } = drawing;
  if (selectedCell === null) {
    return null;
  }
  const grip = gripLineConnectCell(board, lines, selectedCell, pressedCell);
  if (
    grip === null ||
    findLineConnectRoute(board, lines, grip.line) !== null ||
    selectedCell !== findSideTip(board, lines, grip) ||
    !areLineConnectCellsAdjacent(board, selectedCell, pressedCell) ||
    (pressedCell !== grip.otherPath.at(-1) &&
      (split?.line !== grip.line || pressedCell !== grip.path[0]))
  ) {
    return null;
  }
  const joined = advanceSelection(
    board,
    drawing,
    selectedCell,
    pressedCell,
  ).drawing;
  return findLineConnectRoute(board, joined.lines, grip.line) === null
    ? null
    : joined;
}

/** `cell` で握り終えた糸を、続けて延ばせるように選ぶマス。空いたマスなら、選ぶ糸が無いので `null`。 */
function findSelectableCell(
  board: LineConnectBoard,
  { lines, bastings }: LineConnectThreads,
  cell: number,
): number | null {
  if (findLineConnectLineAt(board, lines, cell) !== null) {
    return cell;
  }
  const basting = findLineConnectBastingAt(bastings, cell);
  if (basting === null) {
    return null;
  }
  const isNearerToStart = basting.indexOf(cell) * 2 < basting.length - 1;
  return isNearerToStart ? basting[0]! : basting.at(-1)!;
}

/** 線の無いマスを押しただけで離したときの変化。選んだ先端が届けば延ばし、選んであるしつけ糸なら丸ごと外す。 */
function pressUnstitchedCell(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  cell: number,
): LineConnectDrawingChange {
  const { bastings, selectedCell } = drawing;
  if (
    selectedCell !== null &&
    canLineConnectSelectionReach(board, drawing, cell)
  ) {
    return extendSelection(board, drawing, selectedCell, cell);
  }
  const pressed = findLineConnectBastingAt(bastings, cell);
  if (pressed !== null) {
    return {
      drawing:
        selectedCell !== null && pressed.includes(selectedCell)
          ? {
              ...drawing,
              bastings: bastings.filter((basting) => basting !== pressed),
              selectedCell: null,
            }
          : {
              ...drawing,
              selectedCell: findSelectableCell(board, drawing, cell),
            },
      blockedStep: null,
    };
  }
  const hasSelectedThread =
    selectedCell !== null &&
    findSelectableCell(board, drawing, selectedCell) !== null;
  return hasSelectedThread
    ? { drawing, blockedStep: { cell, reason: "not-adjacent" } }
    : { drawing: { ...drawing, selectedCell: cell }, blockedStep: null };
}

/** 選んだしつけ糸の端の隣にある、線の先端か、まだ引いていない丸を押しただけで離したときの、その組の線になった姿。 */
function joinPressedTip(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  pressedCell: number,
): LineConnectDrawing | null {
  const { lines, bastings, selectedCell } = drawing;
  return selectedCell !== null &&
    findLineConnectBastingAt(bastings, selectedCell) !== null &&
    areLineConnectCellsAdjacent(board, selectedCell, pressedCell) &&
    findLineConnectOpenTip(board, lines, pressedCell) !== null
    ? advanceSelection(board, drawing, selectedCell, pressedCell).drawing
    : null;
}

function pressCell(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  cell: number,
): LineConnectDrawingChange {
  return findLineConnectLineAt(board, drawing.lines, cell) === null
    ? pressUnstitchedCell(board, drawing, cell)
    : {
        drawing: joinPressedSide(board, drawing, cell) ??
          joinPressedTip(board, drawing, cell) ?? {
            ...drawing,
            selectedCell: cell,
          },
        blockedStep: null,
      };
}

export function endLineConnectStroke(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): LineConnectDrawingChange {
  const { stroke } = drawing;
  if (stroke === null) {
    return { drawing, blockedStep: null };
  }
  const { startCell, moved, dragged } = stroke;
  if (!dragged) {
    return pressCell(board, cancelLineConnectStroke(drawing), startCell);
  }
  const drawn: LineConnectThreads = {
    lines: getLineConnectShownLines(board, drawing),
    bastings: getLineConnectShownBastings(board, drawing),
  };
  if (
    moved !== null &&
    moved.line !== null &&
    findLineConnectRoute(board, drawn.lines, moved.line) !== null
  ) {
    return {
      drawing: commitThreads(drawing, drawn, null),
      blockedStep: null,
    };
  }
  const split =
    moved === null || moved.line === null || moved.splitCell === null
      ? drawing.split
      : { line: moved.line, cell: moved.splitCell };
  return {
    drawing: {
      ...commitThreads(
        drawing,
        drawn,
        findSelectableCell(
          board,
          drawn,
          findMovedGripWithTail(drawing)?.path.at(-1) ?? startCell,
        ),
      ),
      ...(split === undefined ? {} : { split }),
    },
    blockedStep: null,
  };
}

export function cancelLineConnectStroke(
  drawing: LineConnectDrawing,
): LineConnectDrawing {
  return drawing.stroke === null ? drawing : { ...drawing, stroke: null };
}

function extendSelection(
  board: LineConnectBoard,
  current: LineConnectDrawing,
  selectedCell: number,
  cell: number,
): LineConnectDrawingChange {
  const { drawing, blockedStep } = advanceSelection(
    board,
    current,
    selectedCell,
    cell,
  );
  return blockedStep === null
    ? endLineConnectStroke(board, drawing)
    : { drawing: current, blockedStep };
}

/** 選んでいる先端を、その向きへ1マス進める。来た向きなら1マス戻す。 */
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
  return extendSelection(
    board,
    cancelLineConnectStroke(current),
    selectedCell,
    cell,
  );
}

export function releaseLineConnectSelection(
  drawing: LineConnectDrawing,
): LineConnectDrawing {
  return drawing.selectedCell === null
    ? drawing
    : { ...drawing, selectedCell: null };
}

/** 盤面の糸を `threads` に置き換える。選んでいた線は、同じ丸の側の先端を選び直す。 */
export function replaceLineConnectThreads(
  board: LineConnectBoard,
  current: LineConnectDrawing,
  threads: LineConnectThreads,
): LineConnectDrawing {
  return {
    ...threads,
    stroke: null,
    selectedCell: findReselectedCell(board, current, threads.lines),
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
