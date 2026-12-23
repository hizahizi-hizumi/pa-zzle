import { type RefObject, useEffect, useRef } from "react";

import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectHeldGrip,
  type LineConnectDrawing,
} from "@/games/line-connect/puzzle/drawing";
import {
  isLineConnectPathConnected,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import { getLineConnectGripHead } from "@/games/line-connect/puzzle/transitions";
import { focusLineConnectCell } from "@/games/line-connect/ui/board/focus-cell";

/** つながると選びが外れるので、線を持っていなければ、いまつながった線の先の丸を返す。 */
function findDrawnHead(
  board: LineConnectBoard,
  previousLines: LineConnectLines,
  drawing: LineConnectDrawing,
): number | null {
  const heldGrip = getLineConnectHeldGrip(drawing);
  if (heldGrip !== null) {
    return getLineConnectGripHead(heldGrip);
  }
  const connectedPath = drawing.lines.find(
    (path, line) =>
      path !== previousLines[line] &&
      isLineConnectPathConnected(board, line, path),
  );
  return connectedPath?.at(-1) ?? null;
}

/** 盤面の中にフォーカスがある間、線の先端のマスへフォーカスを移す。 */
export function useFocusFollowsLine(
  boardRef: RefObject<HTMLElement | null>,
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
): void {
  const previousLinesRef = useRef(drawing.lines);
  useEffect(() => {
    const drawnHead = findDrawnHead(board, previousLinesRef.current, drawing);
    previousLinesRef.current = drawing.lines;
    if (
      drawnHead !== null &&
      boardRef.current?.contains(document.activeElement)
    ) {
      focusLineConnectCell(boardRef.current, drawnHead);
    }
  }, [boardRef, board, drawing]);
}
