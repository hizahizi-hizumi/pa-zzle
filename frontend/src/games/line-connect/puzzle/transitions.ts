import type { BoardTraceStep } from "@/games/board-finger-trace";
import {
  cutLineConnectBastings,
  type LineConnectBastingGrip,
  type LineConnectBastingStep,
  type LineConnectBastings,
  orientLineConnectBastingFrom,
  stepLineConnectBastingGrip,
} from "@/games/line-connect/puzzle/basting";
import {
  areLineConnectCellsAdjacent,
  findLineConnectTerminalLine,
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  createConnectedLineConnectLine,
  findLineConnectRoute,
  type LineConnectLine,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";

/** 組の丸の並びの、どちらの丸から引く線か。 */
type LineConnectSide = 0 | 1;

/** 線の握った所。握った側と、同じ組のもう一方の側を持つ。 */
export type LineConnectGrip = {
  line: number;
  side: LineConnectSide;
  /** 握った側の丸から、先端のマスまで。丸だけを握ったときは1マス。 */
  path: readonly number[];
  /** もう一方の側の丸から、その先端のマスまで。引いていなければ丸の1マス。 */
  otherPath: readonly number[];
  /** 握ったときの `path`。 */
  gripped: readonly number[];
  /** つながった線をここで2本に分けて引いているときの、分けたマス。 */
  splitCell: number | null;
};

export type LineConnectStepRejection =
  | "outside-board"
  | "not-adjacent"
  | "other-terminal"
  | "own-line"
  | "stitched-line";

export type LineConnectStep =
  | { kind: "extended" | "retracted"; path: readonly number[] }
  | {
      kind: "connected";
      line: number;
      /** 組の1つ目の丸からの、つながった道筋。 */
      route: readonly number[];
    }
  | { kind: "rejected"; reason: LineConnectStepRejection };

const oppositeSides = { 0: 1, 1: 0 } as const;

function getLineConnectGripHead({
  path,
}: Pick<LineConnectGrip, "path">): number {
  return path.at(-1)!;
}

export function findLineConnectLineAt(
  board: LineConnectBoard,
  lines: LineConnectLines,
  cell: number,
): number | null {
  const terminalLine = findLineConnectTerminalLine(board, cell);
  if (terminalLine !== null) {
    return terminalLine;
  }
  const line = lines.findIndex((paths) => paths.flat().includes(cell));
  return line < 0 ? null : line;
}

function measureDistance(
  board: LineConnectBoard,
  left: number,
  right: number,
): number {
  const from = getLineConnectCellPosition(board, left);
  const to = getLineConnectCellPosition(board, right);
  return Math.abs(from.row - to.row) + Math.abs(from.column - to.column);
}

/**
 * つながった線を途中で分けるとき、どちらの丸の側を延ばすか。
 * 線に沿って動いたら、その向きへ縮む側。線から離れたら、動いた先に近い丸へ向かうように、遠い方の丸の側。
 */
function chooseSplitSide(
  board: LineConnectBoard,
  route: readonly number[],
  index: number,
  toward: number | null,
): LineConnectSide {
  const longerSide = index >= route.length - 1 - index ? 0 : 1;
  if (toward === null) {
    return longerSide;
  }
  // 角を斜めになぞると、線に沿って2つ先のマスへ移る。
  for (const distance of [1, 2]) {
    if (toward === route[index - distance]) {
      return 0;
    }
    if (toward === route[index + distance]) {
      return 1;
    }
  }
  const distanceFromStart = measureDistance(board, toward, route[0]!);
  const distanceFromGoal = measureDistance(board, toward, route.at(-1)!);
  if (distanceFromStart === distanceFromGoal) {
    return longerSide;
  }
  return distanceFromStart > distanceFromGoal ? 0 : 1;
}

function splitRoute(
  board: LineConnectBoard,
  line: number,
  route: readonly number[],
  index: number,
  toward: number | null,
): LineConnectGrip {
  const side = chooseSplitSide(board, route, index, toward);
  const path =
    side === 0 ? route.slice(0, index + 1) : route.slice(index).reverse();
  const otherPath =
    side === 0 ? route.slice(index + 1).reverse() : route.slice(0, index);
  return {
    line,
    side,
    path,
    otherPath,
    gripped: path,
    splitCell: route[index]!,
  };
}

/**
 * `cell` にある丸か線を握る。`toward` は、これから進むマス。
 * つながった線の丸を握ったときは、もう一方の側を残さず、その丸から引き直す。
 */
export function gripLineConnectCell(
  board: LineConnectBoard,
  lines: LineConnectLines,
  cell: number,
  toward: number | null,
): LineConnectGrip | null {
  const line = findLineConnectLineAt(board, lines, cell);
  if (line === null) {
    return null;
  }
  const pair = board.pairs[line]!;
  const route = findLineConnectRoute(board, lines, line);
  if (route !== null && !pair.includes(cell)) {
    return splitRoute(board, line, route, route.indexOf(cell), toward);
  }
  const paths = lines[line]!;
  const side: LineConnectSide =
    cell === pair[0] || (cell !== pair[1] && paths[0].includes(cell)) ? 0 : 1;
  const path = pair.includes(cell)
    ? [cell]
    : paths[side].slice(0, paths[side].indexOf(cell) + 1);
  const otherSide = oppositeSides[side];
  const otherPath = route === null ? paths[otherSide] : [];
  return {
    line,
    side,
    path,
    otherPath: otherPath.length > 0 ? otherPath : [pair[otherSide]],
    gripped: path,
    splitCell: null,
  };
}

function toRoute(
  { line, side }: LineConnectGrip,
  routeFromGrippedSide: readonly number[],
): LineConnectStep {
  return {
    kind: "connected",
    line,
    route:
      side === 0 ? routeFromGrippedSide : routeFromGrippedSide.toReversed(),
  };
}

/**
 * 分けた線から延ばした先端が、握った側の手前へ戻って触れたときの道筋。
 * どちらの側を延ばすかは動き始めの向きで決めるので、反対の側へ戻す引き直しも、触れた所でつなぐ。
 * 分けた所の先に、もう一方の側が続いていないときは、つながらない。
 */
function findRouteBackToGrippedSide(
  board: LineConnectBoard,
  { path, otherPath, splitCell }: LineConnectGrip,
  cell: number,
): readonly number[] | null {
  const index = path.indexOf(cell);
  const splitIndex = splitCell === null ? -1 : path.indexOf(splitCell);
  if (
    splitCell === null ||
    index >= splitIndex ||
    !areLineConnectCellsAdjacent(board, splitCell, otherPath.at(-1)!)
  ) {
    return null;
  }
  return [
    ...path.slice(0, index + 1),
    ...path.slice(splitIndex).reverse(),
    ...otherPath.toReversed(),
  ];
}

/** 線を隣のマスへ1つ進める。しつけ糸の端に入ると、しつけ糸の反対の端まで線の続きになる。 */
export function stepLineConnectGrip(
  board: LineConnectBoard,
  grip: LineConnectGrip,
  cell: number,
  bastings: LineConnectBastings = [],
): LineConnectStep {
  const { line, path, otherPath } = grip;
  if (path.length >= 2 && path.at(-2) === cell) {
    return { kind: "retracted", path: path.slice(0, -1) };
  }
  if (!areLineConnectCellsAdjacent(board, getLineConnectGripHead(grip), cell)) {
    return { kind: "rejected", reason: "not-adjacent" };
  }
  const touched = otherPath.indexOf(cell);
  if (touched >= 0) {
    return toRoute(grip, [
      ...path,
      ...otherPath.slice(0, touched + 1).reverse(),
    ]);
  }
  if (path.includes(cell)) {
    const route = findRouteBackToGrippedSide(board, grip, cell);
    return route === null
      ? { kind: "rejected", reason: "own-line" }
      : toRoute(grip, route);
  }
  const terminalLine = findLineConnectTerminalLine(board, cell);
  if (terminalLine !== null && terminalLine !== line) {
    return { kind: "rejected", reason: "other-terminal" };
  }
  const joined = orientLineConnectBastingFrom(
    cutLineConnectBastings(bastings, new Set([...path, ...otherPath])),
    cell,
  );
  return { kind: "extended", path: [...path, ...(joined ?? [cell])] };
}

type Unchanged = { kind: "unchanged" };

export type LineConnectTrace = LineConnectStep | Unchanged;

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

/** 指が線の先端からほかの線や丸へ入ったときに、通れないと知らせる理由。 */
const reportedRejections: ReadonlySet<LineConnectStepRejection> = new Set([
  "other-terminal",
  "stitched-line",
]);

/** 指の動き1つ分、先端を進める。斜めに移ったときは、角のマスを通る。 */
function tracePath<Step extends LineConnectStep | LineConnectBastingStep>(
  board: LineConnectBoard,
  path: readonly number[],
  { from, to, horizontalFirst }: BoardTraceStep,
  step: (path: readonly number[], cell: number) => Step,
  canTurnAt: (corner: number) => boolean,
): Step | Unchanged | { kind: "retracted"; path: readonly number[] } {
  const head = path.at(-1)!;
  const movedFromHead = from === head;
  if (movedFromHead && path.length >= 3 && path.at(-3) === to) {
    return { kind: "retracted", path: path.slice(0, -2) };
  }
  const direct = step(path, to);
  if (direct.kind !== "rejected") {
    return direct;
  }
  if (movedFromHead && reportedRejections.has(direct.reason)) {
    return direct;
  }
  if (direct.reason !== "not-adjacent" || !movedFromHead) {
    return { kind: "unchanged" };
  }
  for (const corner of listCorners(board, head, to, horizontalFirst)) {
    if (!canTurnAt(corner)) {
      continue;
    }
    const turned = step(path, corner);
    if (turned.kind === "connected" || turned.kind === "joined") {
      return turned;
    }
    if (turned.kind !== "extended") {
      continue;
    }
    const arrived = step(turned.path, to);
    if (arrived.kind !== "rejected" && arrived.kind !== "retracted") {
      return arrived;
    }
  }
  return { kind: "unchanged" };
}

export function traceLineConnectGrip(
  board: LineConnectBoard,
  grip: LineConnectGrip,
  fingerStep: BoardTraceStep,
  bastings: LineConnectBastings = [],
): LineConnectTrace {
  // 分けたばかりのもう一方の側へ入っても、分ける前の線に戻るだけになる。
  const returnCell =
    getLineConnectGripHead(grip) === grip.splitCell
      ? grip.otherPath.at(-1)
      : undefined;
  return tracePath<LineConnectStep>(
    board,
    grip.path,
    fingerStep,
    (path, cell) =>
      stepLineConnectGrip(board, { ...grip, path }, cell, bastings),
    (corner) => corner !== returnCell,
  );
}

export function traceLineConnectBastingGrip(
  board: LineConnectBoard,
  lines: LineConnectLines,
  grip: LineConnectBastingGrip,
  fingerStep: BoardTraceStep,
): LineConnectBastingStep | Unchanged {
  return tracePath<LineConnectBastingStep>(
    board,
    grip.path,
    fingerStep,
    (path, cell) =>
      stepLineConnectBastingGrip(board, lines, { ...grip, path }, cell),
    () => true,
  );
}

function toDrawnPath(path: readonly number[]): readonly number[] {
  return path.length >= 2 ? path : [];
}

/** ほかの線に通られた線は、通られたマスで切れ、それぞれの丸につながる側だけが残る。 */
function cutLine(
  board: LineConnectBoard,
  lines: LineConnectLines,
  line: number,
  crossedCells: ReadonlySet<number>,
): LineConnectLine {
  function keepUntilCrossed(path: readonly number[]): readonly number[] {
    const crossed = path.findIndex((cell) => crossedCells.has(cell));
    return crossed < 0 ? path : toDrawnPath(path.slice(0, crossed));
  }
  const current = lines[line]!;
  if (!current.flat().some((cell) => crossedCells.has(cell))) {
    return current;
  }
  const route = findLineConnectRoute(board, lines, line);
  return route === null
    ? [keepUntilCrossed(current[0]), keepUntilCrossed(current[1])]
    : [keepUntilCrossed(route), keepUntilCrossed(route.toReversed())];
}

function replaceLine(
  board: LineConnectBoard,
  lines: LineConnectLines,
  line: number,
  drawn: LineConnectLine,
): LineConnectLines {
  const crossedCells = new Set(drawn.flat());
  return lines.map((_, index) =>
    index === line ? drawn : cutLine(board, lines, index, crossedCells),
  );
}

export function drawLineConnectGrip(
  board: LineConnectBoard,
  lines: LineConnectLines,
  {
    line,
    side,
    path,
    otherPath,
  }: Pick<LineConnectGrip, "line" | "side" | "path" | "otherPath">,
): LineConnectLines {
  const drawnPath = toDrawnPath(path);
  const drawnOtherPath = toDrawnPath(otherPath);
  return replaceLine(
    board,
    lines,
    line,
    side === 0 ? [drawnPath, drawnOtherPath] : [drawnOtherPath, drawnPath],
  );
}

export function connectLineConnectRoute(
  board: LineConnectBoard,
  lines: LineConnectLines,
  line: number,
  route: readonly number[],
): LineConnectLines {
  return replaceLine(board, lines, line, createConnectedLineConnectLine(route));
}
