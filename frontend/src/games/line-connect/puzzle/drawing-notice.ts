import { haveSameLineConnectBastings } from "@/games/line-connect/puzzle/basting";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  findLineConnectThreadEnd,
  getLineConnectShownBastings,
  getLineConnectShownLines,
  type LineConnectBlockedStep,
  type LineConnectDrawing,
  type LineConnectDrawingChange,
} from "@/games/line-connect/puzzle/drawing";
import {
  findLineConnectRoute,
  haveSameLineConnectLine,
  type LineConnectLine,
} from "@/games/line-connect/puzzle/state";

/** 1つの操作で盤面の見え方がどう変わったか。重なったときは、つながる・切る・延ばす（縮む）・進めないの順に先のものを知らせる。 */
export type LineConnectNotice =
  | ({ change: "blocked" } & LineConnectBlockedStep)
  | {
      change: "connected";
      line: number;
      /** 指を離す前から、つながった姿を見せていた。 */
      previewed?: true;
    }
  | {
      change: "cut" | "extended" | "shortened";
      line: number;
      /** 線の先端のマス。 */
      head: number;
    }
  | {
      /** しつけ糸だけが延びた・縮んだか外れた。 */
      change: "basted" | "unbasted";
      /** 握っている端のマス。外れて握るものが無ければ `null`。 */
      head: number | null;
    };

function countCells(line: LineConnectLine): number {
  return line.flat().length;
}

function findBastingNotice(
  board: LineConnectBoard,
  before: LineConnectDrawing,
  after: LineConnectDrawing,
): LineConnectNotice | null {
  const shownBefore = getLineConnectShownBastings(board, before);
  const shownAfter = getLineConnectShownBastings(board, after);
  return haveSameLineConnectBastings(shownBefore, shownAfter)
    ? null
    : {
        change:
          shownAfter.flat().length > shownBefore.flat().length
            ? "basted"
            : "unbasted",
        head: findLineConnectThreadEnd(board, after)?.cell ?? null,
      };
}

export function findLineConnectDrawingNotice(
  board: LineConnectBoard,
  before: LineConnectDrawing,
  { drawing: after, blockedStep }: LineConnectDrawingChange,
): LineConnectNotice | null {
  const shownBefore = getLineConnectShownLines(board, before);
  const shownAfter = getLineConnectShownLines(board, after);
  const connectedLine =
    after.stroke === null
      ? after.lines.findIndex(
          (line, index) =>
            findLineConnectRoute(board, after.lines, index) !== null &&
            !haveSameLineConnectLine(line, before.lines[index]!),
        )
      : -1;
  if (connectedLine >= 0) {
    return {
      change: "connected",
      line: connectedLine,
      ...(haveSameLineConnectLine(
        shownBefore[connectedLine]!,
        after.lines[connectedLine]!,
      ) && { previewed: true }),
    };
  }
  const changedLines = shownAfter.flatMap((shown, line) =>
    haveSameLineConnectLine(shown, shownBefore[line]!) ? [] : [line],
  );
  if (changedLines.length === 0) {
    return (
      findBastingNotice(board, before, after) ??
      (blockedStep === null ? null : { change: "blocked", ...blockedStep })
    );
  }
  const head = findLineConnectThreadEnd(board, after);
  if (head === null || head.line === null) {
    return null;
  }
  const { line, cell } = head;
  // 1回のなぞりで同じ線を何マス通っても、切ったのは1回にする。
  const cutsAnotherLine = changedLines.some(
    (changed) =>
      changed !== line &&
      haveSameLineConnectLine(shownBefore[changed]!, before.lines[changed]!) &&
      countCells(shownAfter[changed]!) < countCells(shownBefore[changed]!),
  );
  if (cutsAnotherLine) {
    return { change: "cut", line, head: cell };
  }
  return {
    change:
      countCells(shownAfter[line]!) > countCells(shownBefore[line]!)
        ? "extended"
        : "shortened",
    line,
    head: cell,
  };
}
