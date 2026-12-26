import { haveSameLineConnectBastings } from "@/games/line-connect/puzzle/basting";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  findLineConnectHeldHead,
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

/** つながっていた線が、横切られて切れた所。 */
export type LineConnectCut = {
  line: number;
  /** 切れる前の道筋。 */
  route: readonly number[];
  /** 道筋のうち、線の通らなくなったマス。端の丸は含めない。 */
  brokenCells: readonly number[];
};

type HeadMove = {
  line: number;
  /** 線の先端のマス。 */
  head: number;
  /** 指を離すのを待たずに、つながった姿を見せ始めたときの、つないだ先端のマス。 */
  previewedFrom?: number;
};

/** 1つの操作で盤面の見え方がどう変わったか。重なったときは、つながる・切る・延ばす（縮む）・進めないの順に先のものを知らせる。 */
export type LineConnectNotice =
  | ({ change: "blocked" } & LineConnectBlockedStep)
  | {
      change: "connected";
      line: number;
      /** つないだ先端のマス。 */
      from?: number;
      /** 指を離す前から、つながった姿を見せていた。 */
      previewed?: true;
    }
  | ({ change: "extended" | "shortened" } & HeadMove)
  | ({
      change: "cut";
      /** 引きかけの線を切っただけなら空。 */
      cuts: readonly LineConnectCut[];
    } & HeadMove)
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

function describeCut(
  board: LineConnectBoard,
  line: number,
  before: LineConnectLines,
  after: LineConnectLines,
): LineConnectCut | null {
  const route = findLineConnectRoute(board, before, line);
  if (route === null) {
    return null;
  }
  const remainingCells = new Set([
    ...after[line]!.flat(),
    ...board.pairs[line]!,
  ]);
  return {
    line,
    route,
    brokenCells: route.filter((cell) => !remainingCells.has(cell)),
  };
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
    const from = findLineConnectHeldHead(board, before)?.cell;
    return {
      change: "connected",
      line: connectedLine,
      ...(from !== undefined && { from }),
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
  const headMove: HeadMove = {
    line,
    head: cell,
    ...(previewsConnection && {
      previewedFrom: findLineConnectHeldHead(board, after)?.cell ?? cell,
    }),
  };
  if (cutLines.length > 0) {
    const cuts = cutLines.flatMap(
      (cutLine) => describeCut(board, cutLine, shownBefore, shownAfter) ?? [],
    );
    return { change: "cut", cuts, ...headMove };
  }
  // 引いてあった反対側の線とつながった姿は、マスの数が増えない。
  const extended =
    previewsConnection ||
    countCells(shownAfter[line]!) > countCells(shownBefore[line]!);
  return { change: extended ? "extended" : "shortened", ...headMove };
}
