import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectShownLines,
  type LineConnectBlockedStep,
  type LineConnectDrawing,
  type LineConnectDrawingChange,
} from "@/games/line-connect/puzzle/drawing";
import {
  haveSameLineConnectCells,
  isLineConnectPathConnected,
} from "@/games/line-connect/puzzle/state";

/** 1つの操作で盤面の見え方がどう変わったか。重なったときは、つながる・切る・延ばす（縮む）の順に先のものを知らせる。 */
export type LineConnectNotice =
  | ({ change: "blocked" } & LineConnectBlockedStep)
  | {
      change: "connected" | "cut" | "extended" | "shortened";
      line: number;
      /** 線の先端のマス。線が無くなったときは、その線を引いていた丸。 */
      head: number;
    };

export function findLineConnectDrawingNotice(
  board: LineConnectBoard,
  before: LineConnectDrawing,
  { drawing: after, blockedStep }: LineConnectDrawingChange,
): LineConnectNotice | null {
  if (blockedStep !== null) {
    return { change: "blocked", ...blockedStep };
  }
  const shownBefore = getLineConnectShownLines(board, before);
  const shownAfter = getLineConnectShownLines(board, after);
  const changedLines = shownAfter.flatMap((path, line) =>
    haveSameLineConnectCells(path, shownBefore[line]!) ? [] : [line],
  );
  // 相手の丸に入ると選びが外れるので、変わる前に持っていた線も見る。
  const drawnLine =
    (after.stroke ?? after.selection ?? before.stroke ?? before.selection)
      ?.line ?? null;
  if (drawnLine === null || changedLines.length === 0) {
    return null;
  }
  const path = shownAfter[drawnLine]!;
  const previousPath = shownBefore[drawnLine]!;
  const notice = {
    line: drawnLine,
    head:
      path.at(-1) ??
      (after.stroke ?? after.selection)?.path[0] ??
      previousPath[0]!,
  };
  if (
    changedLines.includes(drawnLine) &&
    isLineConnectPathConnected(board, drawnLine, path) &&
    after.stroke === null
  ) {
    return { change: "connected", ...notice };
  }
  const cutsAnotherLine = changedLines.some(
    (line) =>
      line !== drawnLine &&
      shownAfter[line]!.length < shownBefore[line]!.length,
  );
  if (cutsAnotherLine) {
    return { change: "cut", ...notice };
  }
  return {
    change: path.length > previousPath.length ? "extended" : "shortened",
    ...notice,
  };
}
