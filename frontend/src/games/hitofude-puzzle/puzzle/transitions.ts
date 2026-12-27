import type { BoardTraceStep } from "@/games/board-finger-trace";
import {
  areHitofudePuzzleCellsAdjacent,
  getHitofudePuzzleCellPosition,
  type HitofudePuzzleBoard,
  isHitofudePuzzleCellOnBoard,
  isHitofudePuzzleHole,
} from "@/games/hitofude-puzzle/puzzle/board";
import {
  getHitofudePuzzleHead,
  type HitofudePuzzlePuzzleState,
} from "@/games/hitofude-puzzle/puzzle/state";

export type HitofudePuzzleExtensionRejection =
  | "outside-board"
  | "not-adjacent"
  | "hole"
  | "visited";

export type HitofudePuzzleExtension =
  | { kind: "extended"; state: HitofudePuzzlePuzzleState }
  | { kind: "rejected"; reason: HitofudePuzzleExtensionRejection };

export type HitofudePuzzleHeadMove =
  | { kind: "extended"; state: HitofudePuzzlePuzzleState }
  | { kind: "retracted"; state: HitofudePuzzlePuzzleState }
  | { kind: "rejected"; reason: HitofudePuzzleExtensionRejection };

function findExtensionRejection(
  board: HitofudePuzzleBoard,
  state: HitofudePuzzlePuzzleState,
  cell: number,
): HitofudePuzzleExtensionRejection | null {
  const head = getHitofudePuzzleHead(state);
  if (!isHitofudePuzzleCellOnBoard(board.size, cell)) {
    return "outside-board";
  }
  if (!areHitofudePuzzleCellsAdjacent(board.size, head, cell)) {
    return "not-adjacent";
  }
  if (isHitofudePuzzleHole(board, cell)) {
    return "hole";
  }
  if (state.path.includes(cell)) {
    return "visited";
  }
  return null;
}

export function extendHitofudePuzzle(
  board: HitofudePuzzleBoard,
  state: HitofudePuzzlePuzzleState,
  cell: number,
): HitofudePuzzleExtension {
  const rejection = findExtensionRejection(board, state, cell);
  if (rejection !== null) {
    return { kind: "rejected", reason: rejection };
  }
  return { kind: "extended", state: { path: [...state.path, cell] } };
}

export function retractHitofudePuzzle(
  state: HitofudePuzzlePuzzleState,
): HitofudePuzzlePuzzleState {
  if (state.path.length <= 1) {
    return state;
  }
  return { path: state.path.slice(0, -1) };
}

export function rewindHitofudePuzzle(
  state: HitofudePuzzlePuzzleState,
  cell: number,
): HitofudePuzzlePuzzleState {
  const position = state.path.indexOf(cell);
  if (position < 0 || position === state.path.length - 1) {
    return state;
  }
  return { path: state.path.slice(0, position + 1) };
}

export function moveHitofudePuzzleHead(
  board: HitofudePuzzleBoard,
  state: HitofudePuzzlePuzzleState,
  cell: number,
): HitofudePuzzleHeadMove {
  if (state.path.length >= 2 && state.path.at(-2) === cell) {
    return { kind: "retracted", state: retractHitofudePuzzle(state) };
  }
  return extendHitofudePuzzle(board, state, cell);
}

export type HitofudePuzzleTrace =
  | { kind: "extended"; state: HitofudePuzzlePuzzleState }
  | { kind: "retracted"; state: HitofudePuzzlePuzzleState }
  | { kind: "unchanged" }
  | { kind: "rejected"; reason: HitofudePuzzleExtensionRejection };

export type HitofudePuzzleTraceStep = BoardTraceStep;

function listCellsTowards(
  size: number,
  head: number,
  to: number,
  horizontalFirst: boolean,
): number[][] {
  const { row: headRow, column: headColumn } = getHitofudePuzzleCellPosition(
    size,
    head,
  );
  const { row, column } = getHitofudePuzzleCellPosition(size, to);
  const rowDelta = row - headRow;
  const columnDelta = column - headColumn;
  if (Math.abs(rowDelta) === 1 && Math.abs(columnDelta) === 1) {
    const horizontalCorner = headRow * size + column;
    const verticalCorner = row * size + headColumn;
    const corners = horizontalFirst
      ? [horizontalCorner, verticalCorner]
      : [verticalCorner, horizontalCorner];
    return corners.map((corner) => [corner, to]);
  }
  if (rowDelta !== 0 && columnDelta !== 0) {
    return [];
  }
  const distance = Math.abs(rowDelta) + Math.abs(columnDelta);
  const stride = Math.sign(rowDelta) * size + Math.sign(columnDelta);
  return [
    Array.from({ length: distance }, (_, index) => head + stride * (index + 1)),
  ];
}

function extendThrough(
  board: HitofudePuzzleBoard,
  state: HitofudePuzzlePuzzleState,
  cells: readonly number[],
): HitofudePuzzlePuzzleState | null {
  let current = state;
  for (const cell of cells) {
    const extension = extendHitofudePuzzle(board, current, cell);
    if (extension.kind === "rejected") {
      return null;
    }
    current = extension.state;
  }
  return current;
}

export function traceHitofudePuzzle(
  board: HitofudePuzzleBoard,
  state: HitofudePuzzlePuzzleState,
  { from, to, horizontalFirst }: HitofudePuzzleTraceStep,
): HitofudePuzzleTrace {
  const head = getHitofudePuzzleHead(state);
  const movedFromHead = from === head;
  if (state.path.length >= 2 && state.path.at(-2) === to) {
    return { kind: "retracted", state: retractHitofudePuzzle(state) };
  }
  if (movedFromHead && state.path.length >= 3 && state.path.at(-3) === to) {
    return { kind: "retracted", state: { path: state.path.slice(0, -2) } };
  }
  if (!isHitofudePuzzleCellOnBoard(board.size, to) || state.path.includes(to)) {
    return { kind: "unchanged" };
  }
  if (areHitofudePuzzleCellsAdjacent(board.size, head, to)) {
    const extension = extendHitofudePuzzle(board, state, to);
    if (extension.kind === "extended") {
      return extension;
    }
    return movedFromHead ? extension : { kind: "unchanged" };
  }
  if (!movedFromHead) {
    return { kind: "unchanged" };
  }
  for (const cells of listCellsTowards(board.size, head, to, horizontalFirst)) {
    const extended = extendThrough(board, state, cells);
    if (extended !== null) {
      return { kind: "extended", state: extended };
    }
  }
  return { kind: "unchanged" };
}
