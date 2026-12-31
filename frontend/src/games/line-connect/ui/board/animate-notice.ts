import {
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectBlockedStep } from "@/games/line-connect/puzzle/drawing";
import type { LineConnectNotice } from "@/games/line-connect/puzzle/drawing-notice";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { measureSvgUnitsPerScreenPx, playRefusalNudge } from "@/lib/motion";

type FigurePart = keyof typeof lineConnectFigureParts;

/** 進めなかった丸とマスの印が消えるまで。 */
export const LINE_CONNECT_BLOCKED_MARK_MS = 450;
const markKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];

function listParts(
  figure: SVGSVGElement,
  part: FigurePart,
  value?: number,
): Element[] {
  const attribute = lineConnectFigureParts[part];
  return Array.from(
    figure.querySelectorAll(
      value === undefined ? `[${attribute}]` : `[${attribute}="${value}"]`,
    ),
  );
}

const blockedMarkParts = {
  "outside-board": null,
  "own-line": null,
  "other-terminal": "refusedTerminal",
  "not-adjacent": "unreachedMark",
  "stitched-line": "unreachedMark",
} as const satisfies Record<
  LineConnectBlockedStep["reason"],
  FigurePart | null
>;

/** `from` のマスから `to` のマスへの、長さ 1 の向き。 */
function getDirection(
  board: Pick<LineConnectBoard, "width">,
  from: number,
  to: number,
): { x: number; y: number } | undefined {
  const start = getLineConnectCellPosition(board, from);
  const end = getLineConnectCellPosition(board, to);
  const x = end.column - start.column;
  const y = end.row - start.row;
  const distance = Math.hypot(x, y);
  return distance === 0 ? undefined : { x: x / distance, y: y / distance };
}

function animateBlocked(
  figure: SVGSVGElement,
  board: Pick<LineConnectBoard, "width">,
  { cell, reason }: Extract<LineConnectNotice, { change: "blocked" }>,
): void {
  for (const held of listParts(figure, "heldHead")) {
    const heldCell = Number(held.getAttribute(lineConnectFigureParts.heldHead));
    const toward =
      cell === null ? undefined : getDirection(board, heldCell, cell);
    // 丸を握っているときの印は丸を囲む輪なので、丸も一緒に寄せる。
    for (const part of [held, ...listParts(figure, "terminal", heldCell)]) {
      playRefusalNudge(part, {
        ...(toward && { toward }),
        unitsPerScreenPx: measureSvgUnitsPerScreenPx(part),
      });
    }
  }
  const mark = blockedMarkParts[reason];
  if (mark !== null) {
    for (const element of listParts(figure, mark)) {
      element.animate?.(markKeyframes, LINE_CONNECT_BLOCKED_MARK_MS);
    }
  }
}

/** 進めなかったことを、寄せて戻す動きと印で見せる。 */
export function animateLineConnectNotice(
  figure: SVGSVGElement | null,
  board: Pick<LineConnectBoard, "width">,
  notice: LineConnectNotice,
): void {
  if (figure === null) {
    return;
  }
  if (notice.change === "blocked") {
    animateBlocked(figure, board, notice);
  }
}
