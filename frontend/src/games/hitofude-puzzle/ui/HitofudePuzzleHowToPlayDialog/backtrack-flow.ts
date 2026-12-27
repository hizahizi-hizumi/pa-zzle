import type { HitofudePuzzleTraceStep } from "@/games/hitofude-puzzle/puzzle/transitions";
import {
  beginHitofudePuzzleSessionStroke,
  createHitofudePuzzleSession,
  endHitofudePuzzleSessionStroke,
  type HitofudePuzzleSession,
  traceHitofudePuzzleSessionStroke,
  undoHitofudePuzzleSession,
} from "@/games/hitofude-puzzle/session/session";
import type {
  HitofudePuzzleHowToPlayBacktrackFlow,
  HitofudePuzzleHowToPlayFlowStep,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";

export type HitofudePuzzleBacktrackFrame = {
  path: readonly number[];
  pressedCell: number | null;
  addedBacktracks: number;
};

export type HitofudePuzzleBacktrackFigure = {
  frames: readonly HitofudePuzzleBacktrackFrame[];
  backtrackCount: number;
};

const OPERATED_AT = 0;

function listTraceSteps(
  from: number,
  cells: readonly number[],
): HitofudePuzzleTraceStep[] {
  return cells.map((to, index) => ({
    from: index === 0 ? from : cells[index - 1]!,
    to,
    horizontalFirst: true,
  }));
}

export function strokeHitofudePuzzleSession(
  session: HitofudePuzzleSession,
  cell: number,
  cells: readonly number[],
): HitofudePuzzleSession {
  let current = beginHitofudePuzzleSessionStroke(
    session,
    cell,
    OPERATED_AT,
  ).session;
  for (const step of listTraceSteps(cell, cells)) {
    current = traceHitofudePuzzleSessionStroke(
      current,
      step,
      OPERATED_AT,
    ).session;
  }
  return endHitofudePuzzleSessionStroke(current);
}

function getHead(session: HitofudePuzzleSession): number {
  return session.puzzleState.path.at(-1)!;
}

function playStep(
  session: HitofudePuzzleSession,
  step: HitofudePuzzleHowToPlayFlowStep,
): HitofudePuzzleSession {
  switch (step.kind) {
    case "press":
      return strokeHitofudePuzzleSession(session, step.cell, []);
    case "trace":
      return strokeHitofudePuzzleSession(session, getHead(session), step.cells);
    case "pressAndTrace":
      return strokeHitofudePuzzleSession(session, step.cell, step.cells);
    case "undo":
      return undoHitofudePuzzleSession(session);
  }
}

export function playHitofudePuzzleBacktrackFlow({
  board,
  start,
  steps,
}: HitofudePuzzleHowToPlayBacktrackFlow): HitofudePuzzleBacktrackFigure {
  let session = strokeHitofudePuzzleSession(
    createHitofudePuzzleSession(board, OPERATED_AT),
    board.start,
    start.slice(1),
  );
  const frames: HitofudePuzzleBacktrackFrame[] = [
    { path: session.puzzleState.path, pressedCell: null, addedBacktracks: 0 },
  ];
  for (const step of steps) {
    const before = session.backtrackCount;
    session = playStep(session, step);
    frames.push({
      path: session.puzzleState.path,
      pressedCell:
        step.kind === "press" || step.kind === "pressAndTrace"
          ? step.cell
          : null,
      addedBacktracks: session.backtrackCount - before,
    });
  }
  return { frames, backtrackCount: session.backtrackCount };
}
