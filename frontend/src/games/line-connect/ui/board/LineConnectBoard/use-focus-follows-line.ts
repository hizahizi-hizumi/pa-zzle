import { type RefObject, useEffect, useRef } from "react";

import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  findLineConnectHeldHead,
  type LineConnectDrawing,
} from "@/games/line-connect/puzzle/drawing";
import { findLineConnectRoute } from "@/games/line-connect/puzzle/state";
import { findLineConnectLineAt } from "@/games/line-connect/puzzle/transitions";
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

/** 盤面の中にフォーカスがある間、線の先端のマスへフォーカスを移す。 */
export function useFocusFollowsLine(
  boardRef: RefObject<HTMLElement | null>,
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): void {
  const previousDrawingRef = useRef(drawing);
  useEffect(() => {
    const previousDrawing = previousDrawingRef.current;
    previousDrawingRef.current = drawing;
    // つながると選びが外れて先端が無くなるので、触れた先のマスへ移す。
    const cell =
      findLineConnectHeldHead(board, drawing)?.cell ??
      findTouchedCell(board, previousDrawing, drawing);
    if (cell !== null && boardRef.current?.contains(document.activeElement)) {
      focusLineConnectCell(boardRef.current, cell);
    }
  }, [boardRef, board, drawing]);
}
