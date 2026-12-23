import { type RefObject, useEffect, useRef } from "react";

import {
  areLineConnectCellsAdjacent,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  findLineConnectHeldHead,
  type LineConnectDrawing,
} from "@/games/line-connect/puzzle/drawing";
import { findLineConnectRoute } from "@/games/line-connect/puzzle/state";
import {
  findLineConnectLineAt,
  findLineConnectOtherSideTail,
} from "@/games/line-connect/puzzle/transitions";
import { focusLineConnectCell } from "@/games/line-connect/ui/board/focus-cell";

/** 選んでいた先端から1マス進んでつながったときの、触れた先のマス。 */
function findTouchedCell(
  board: LineConnectBoard,
  { lines: previousLines, selectedCell }: LineConnectDrawing,
  { lines }: LineConnectDrawing,
): number | null {
  const line =
    selectedCell === null
      ? null
      : findLineConnectLineAt(board, previousLines, selectedCell);
  if (
    selectedCell === null ||
    line === null ||
    lines[line] === previousLines[line]
  ) {
    return null;
  }
  const route = findLineConnectRoute(board, lines, line) ?? [];
  const drawnPath =
    previousLines[line]!.find((path) => path.includes(selectedCell)) ?? [];
  const index = route.indexOf(selectedCell);
  return (
    [route[index - 1], route[index + 1]].find(
      (cell) => cell !== undefined && !drawnPath.includes(cell),
    ) ?? null
  );
}

/** なぞった線がつながって終わったときの、線を引き終えたマス。 */
function findStrokeEndCell(
  board: LineConnectBoard,
  previous: LineConnectDrawing,
  { lines, stroke }: LineConnectDrawing,
): number | null {
  const moved = previous.stroke?.moved ?? null;
  if (
    stroke !== null ||
    moved === null ||
    moved.line === null ||
    lines[moved.line] === previous.lines[moved.line] ||
    findLineConnectRoute(board, lines, moved.line) === null
  ) {
    return null;
  }
  const { path, side, line } = moved;
  const head = path.at(-1)!;
  const goal = board.pairs[line]![side === 0 ? 1 : 0];
  const releasedOnLine =
    findLineConnectOtherSideTail(moved).length > 0 &&
    !areLineConnectCellsAdjacent(board, head, goal);
  return releasedOnLine ? head : goal;
}

/**
 * 盤面の中にフォーカスがある間、線の先端のマスへフォーカスを移す。
 * フォーカスが無ければ、操作を終えた所を、次にフォーカスが入るマスとして伝える。
 */
export function useFocusFollowsLine(
  boardRef: RefObject<HTMLElement | null>,
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  onChangeFocusCell: (cell: number) => void,
): void {
  const previousDrawingRef = useRef(drawing);
  useEffect(() => {
    const previousDrawing = previousDrawingRef.current;
    previousDrawingRef.current = drawing;
    // つながると選びが外れて先端が無くなるので、線を引き終えたマスへ移す。
    const cell =
      findLineConnectHeldHead(board, drawing)?.cell ??
      findStrokeEndCell(board, previousDrawing, drawing) ??
      findTouchedCell(board, previousDrawing, drawing);
    if (cell === null) {
      return;
    }
    if (boardRef.current?.contains(document.activeElement)) {
      focusLineConnectCell(boardRef.current, cell);
    } else if (drawing.stroke === null) {
      onChangeFocusCell(cell);
    }
  }, [boardRef, board, drawing, onChangeFocusCell]);
}
