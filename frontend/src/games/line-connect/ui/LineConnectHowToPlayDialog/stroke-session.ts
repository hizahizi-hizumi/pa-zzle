import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectSessionStroke,
  createLineConnectSession,
  endLineConnectSessionStroke,
  type LineConnectSession,
  traceLineConnectSessionStroke,
} from "@/games/line-connect/session/session";
import type { LineConnectHowToPlayStroke } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";

/** 遊び方では時間を使わないので、どの操作も同じ時刻にする。 */
export const HOW_TO_PLAY_OPERATED_AT = 0;

export function strokeLineConnectSession(
  session: LineConnectSession,
  cells: LineConnectHowToPlayStroke,
): LineConnectSession {
  const [start, ...rest] = cells;
  if (start === undefined) {
    throw new RangeError("A stroke must start on a cell");
  }
  const traced = traceLineConnectSessionStroke(
    beginLineConnectSessionStroke(session, start),
    rest.map((to, index) => ({
      from: cells[index]!,
      to,
      horizontalFirst: true,
    })),
    HOW_TO_PLAY_OPERATED_AT,
  );
  return endLineConnectSessionStroke(traced.session, HOW_TO_PLAY_OPERATED_AT)
    .session;
}

export function createStrokedLineConnectSession(
  board: LineConnectBoard,
  strokes: readonly LineConnectHowToPlayStroke[],
): LineConnectSession {
  return strokes.reduce(
    strokeLineConnectSession,
    createLineConnectSession({ board }, HOW_TO_PLAY_OPERATED_AT),
  );
}
