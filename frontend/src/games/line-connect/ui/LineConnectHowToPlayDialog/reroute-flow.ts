import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import {
  type LineConnectSession,
  undoLineConnectSession,
} from "@/games/line-connect/session/session";
import type {
  LineConnectHowToPlayFlowStep,
  LineConnectHowToPlayRerouteFlow,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import {
  createStrokedLineConnectSession,
  strokeLineConnectSession,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/stroke-session";

export type LineConnectRerouteFrame = {
  drawing: LineConnectDrawing;
  addedReroutes: number;
};

export type LineConnectRerouteFigure = {
  frames: readonly LineConnectRerouteFrame[];
  rerouteCount: number;
};

function playStep(
  session: LineConnectSession,
  step: LineConnectHowToPlayFlowStep,
): LineConnectSession {
  switch (step.kind) {
    case "trace":
      return strokeLineConnectSession(session, step.cells);
    case "undo":
      return undoLineConnectSession(session);
  }
}

export function playLineConnectRerouteFlow({
  board,
  strokes,
  steps,
}: LineConnectHowToPlayRerouteFlow): LineConnectRerouteFigure {
  let session = createStrokedLineConnectSession(board, strokes);
  const frames: LineConnectRerouteFrame[] = [
    { drawing: session.puzzleState, addedReroutes: 0 },
  ];
  for (const step of steps) {
    const before = session.rerouteCount;
    session = playStep(session, step);
    frames.push({
      drawing: session.puzzleState,
      addedReroutes: session.rerouteCount - before,
    });
  }
  return { frames, rerouteCount: session.rerouteCount };
}
