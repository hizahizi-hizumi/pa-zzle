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
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";

type HeadMove = {
  line: number;
  /** 線の先端のマス。 */
  head: number;
};

/** 1つの操作で盤面の見え方がどう変わったか。重なったときは、つながる・切る・延ばす（縮む）・進めないの順に先のものを知らせる。 */
export type LineConnectNotice =
  | ({ change: "blocked" } & LineConnectBlockedStep)
  | { change: "connected"; line: number }
  | ({ change: "extended" | "shortened" | "cut" } & HeadMove)
  | {
      /** 下書きの線だけが延びた・縮んだか外れた。 */
      change: "basted" | "unbasted";
      /** 握っている端のマス。外れて握るものが無ければ `null`。 */
      head: number | null;
    };

/** 仮につながった姿を、いま見せ始めたか。来た道を戻って、なぞる前のつながった線に返っただけなら含めない。 */
function startsConnectionPreview(
  board: LineConnectBoard,
  line: number,
  shownBefore: LineConnectLines,
  shownAfter: LineConnectLines,
  settled: LineConnectLines,
): boolean {
  return (
    findLineConnectRoute(board, shownAfter, line) !== null &&
    findLineConnectRoute(board, shownBefore, line) === null &&
    !haveSameLineConnectLine(shownAfter[line]!, settled[line]!)
  );
}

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
    return { change: "connected", line: connectedLine };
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
  const cutLines = changedLines.filter(
    (changed) =>
      changed !== line &&
      haveSameLineConnectLine(shownBefore[changed]!, before.lines[changed]!) &&
      countCells(shownAfter[changed]!) < countCells(shownBefore[changed]!),
  );
  const previewsConnection = startsConnectionPreview(
    board,
    line,
    shownBefore,
    shownAfter,
    after.lines,
  );
  const headMove: HeadMove = { line, head: cell };
  if (cutLines.length > 0) {
    return { change: "cut", ...headMove };
  }
  // 引いてあった反対側の線とつながった姿は、マスの数が増えない。
  const extended =
    previewsConnection ||
    countCells(shownAfter[line]!) > countCells(shownBefore[line]!);
  return { change: extended ? "extended" : "shortened", ...headMove };
}
