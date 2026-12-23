import {
  areLineConnectCellsAdjacent,
  findLineConnectTerminalLine,
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  getLineConnectGoalCell,
  haveSameLineConnectCells,
  isLineConnectPathConnected,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";

/** 線の握った所。`path` は丸から握ったマスまでの並びで、丸だけを握ったときは1マス。 */
export type LineConnectGrip = {
  line: number;
  path: readonly number[];
};

export type LineConnectStepRejection =
  | "outside-board"
  | "not-adjacent"
  | "other-terminal"
  | "own-line"
  | "connected";

export type LineConnectStep =
  | { kind: "extended" | "retracted" | "connected"; path: readonly number[] }
  | { kind: "rejected"; reason: LineConnectStepRejection };

export function getLineConnectGripHead({ path }: LineConnectGrip): number {
  return path.at(-1)!;
}

/**
 * 丸を握ると、その丸だけの道筋から引き直す。
 * つなぎ終えた線の途中を握ると、どちらの丸から引いた線かは見えないので、長く残る側を残す。
 */
export function gripLineConnectCell(
  board: LineConnectBoard,
  lines: LineConnectLines,
  cell: number,
): LineConnectGrip | null {
  const terminalLine = findLineConnectTerminalLine(board, cell);
  if (terminalLine !== null) {
    return { line: terminalLine, path: [cell] };
  }
  const line = lines.findIndex((path) => path.includes(cell));
  if (line < 0) {
    return null;
  }
  const path = lines[line]!;
  const index = path.indexOf(cell);
  const fromStart = path.slice(0, index + 1);
  const fromGoal = path.slice(index).reverse();
  return {
    line,
    path:
      isLineConnectPathConnected(board, line, path) &&
      fromGoal.length > fromStart.length
        ? fromGoal
        : fromStart,
  };
}

function findStepRejection(
  board: LineConnectBoard,
  { line, path }: LineConnectGrip,
  cell: number,
): LineConnectStepRejection | null {
  if (isLineConnectPathConnected(board, line, path)) {
    return "connected";
  }
  if (!areLineConnectCellsAdjacent(board, path.at(-1)!, cell)) {
    return "not-adjacent";
  }
  if (path.includes(cell)) {
    return "own-line";
  }
  const terminalLine = findLineConnectTerminalLine(board, cell);
  return terminalLine === null || terminalLine === line
    ? null
    : "other-terminal";
}

export function stepLineConnectGrip(
  board: LineConnectBoard,
  grip: LineConnectGrip,
  cell: number,
): LineConnectStep {
  const { line, path } = grip;
  if (path.length >= 2 && path.at(-2) === cell) {
    return { kind: "retracted", path: path.slice(0, -1) };
  }
  const reason = findStepRejection(board, grip, cell);
  if (reason !== null) {
    return { kind: "rejected", reason };
  }
  return {
    kind:
      cell === getLineConnectGoalCell(board, line, path)
        ? "connected"
        : "extended",
    path: [...path, cell],
  };
}

/** 指が1つのマスから次のマスへ移ったこと。斜めに移ることもある。 */
export type LineConnectTraceStep = {
  from: number;
  to: number;
  horizontalFirst: boolean;
};

export type LineConnectTrace = LineConnectStep | { kind: "unchanged" };

function listCorners(
  { width }: LineConnectBoard,
  from: number,
  to: number,
  horizontalFirst: boolean,
): number[] {
  const start = getLineConnectCellPosition({ width }, from);
  const end = getLineConnectCellPosition({ width }, to);
  if (
    Math.abs(start.row - end.row) !== 1 ||
    Math.abs(start.column - end.column) !== 1
  ) {
    return [];
  }
  const horizontalCorner = start.row * width + end.column;
  const verticalCorner = end.row * width + start.column;
  return horizontalFirst
    ? [horizontalCorner, verticalCorner]
    : [verticalCorner, horizontalCorner];
}

/** なぞりの途中で指が自分の線に触れただけでは、直前のマスへ戻るとき以外は何もしない。 */
export function traceLineConnectGrip(
  board: LineConnectBoard,
  grip: LineConnectGrip,
  { from, to, horizontalFirst }: LineConnectTraceStep,
): LineConnectTrace {
  const { line, path } = grip;
  const head = getLineConnectGripHead(grip);
  const movedFromHead = from === head;
  if (movedFromHead && path.length >= 3 && path.at(-3) === to) {
    return { kind: "retracted", path: path.slice(0, -2) };
  }
  const step = stepLineConnectGrip(board, grip, to);
  if (step.kind !== "rejected") {
    return step;
  }
  if (step.reason === "other-terminal" && movedFromHead) {
    return step;
  }
  if (step.reason !== "not-adjacent" || !movedFromHead) {
    return { kind: "unchanged" };
  }
  for (const corner of listCorners(board, head, to, horizontalFirst)) {
    const turned = stepLineConnectGrip(board, grip, corner);
    if (turned.kind !== "extended") {
      continue;
    }
    const arrived = stepLineConnectGrip(board, { line, path: turned.path }, to);
    if (arrived.kind === "extended" || arrived.kind === "connected") {
      return arrived;
    }
  }
  return { kind: "unchanged" };
}

function toDrawnPath(path: readonly number[]): readonly number[] {
  return path.length >= 2 ? path : [];
}

/** ほかの線に通られた線は、丸につながる側だけが残る。つなぎ終えていた線は、両側のうち長い方を残す。 */
function cutLine(
  board: LineConnectBoard,
  line: number,
  path: readonly number[],
  crossedCells: ReadonlySet<number>,
): readonly number[] {
  const firstCut = path.findIndex((cell) => crossedCells.has(cell));
  if (firstCut < 0) {
    return path;
  }
  const fromStart = path.slice(0, firstCut);
  const lastCut = path.findLastIndex((cell) => crossedCells.has(cell));
  const fromGoal = path.slice(lastCut + 1).reverse();
  return toDrawnPath(
    isLineConnectPathConnected(board, line, path) &&
      fromGoal.length > fromStart.length
      ? fromGoal
      : fromStart,
  );
}

/** `anchor`（握ったときの道筋）から動いていないか、そこへ戻ったときは、線を変えない。 */
export function drawLineConnectGrip(
  board: LineConnectBoard,
  lines: LineConnectLines,
  { line, path }: LineConnectGrip,
  anchor: readonly number[],
): LineConnectLines {
  if (haveSameLineConnectCells(path, anchor)) {
    return lines;
  }
  const crossedCells = new Set(path);
  return lines.map((current, index) =>
    index === line
      ? toDrawnPath(path)
      : cutLine(board, index, current, crossedCells),
  );
}
