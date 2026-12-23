import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectHeldHead } from "@/games/line-connect/puzzle/drawing";
import type { LineConnectNotice } from "@/games/line-connect/puzzle/drawing-notice";
import {
  createConnectedLineConnectLine,
  createInitialLineConnectLines,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";

export type LineConnectGoalFrame = {
  lines: LineConnectLines;
  heldHead: LineConnectHeldHead | null;
  /** この姿でつながった線の知らせ。 */
  notice: Extract<LineConnectNotice, { change: "connected" }> | null;
};

/** 始まりの盤面から、線を番号の順に1マスずつ引いて、全部つなぐまでの姿。 */
export function listLineConnectGoalFrames(
  board: LineConnectBoard,
  routes: readonly (readonly number[])[],
): LineConnectGoalFrame[] {
  const start = createInitialLineConnectLines(board);
  return [
    { lines: start, heldHead: null, notice: null },
    ...routes.flatMap((route, line) =>
      route.slice(1).map(function drawTo(cell, index): LineConnectGoalFrame {
        const path = route.slice(0, index + 2);
        const connected = path.length === route.length;
        return {
          lines: start.map((empty, other) => {
            if (other === line) {
              return createConnectedLineConnectLine(path);
            }
            return other < line
              ? createConnectedLineConnectLine(routes[other]!)
              : empty;
          }),
          heldHead: connected ? null : { line, cell, path },
          notice: connected ? { change: "connected", line } : null,
        };
      }),
    ),
  ];
}
