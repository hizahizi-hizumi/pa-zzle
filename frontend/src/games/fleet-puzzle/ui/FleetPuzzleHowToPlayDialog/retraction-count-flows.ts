import type { FleetPuzzleLine } from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzlePress } from "@/games/fleet-puzzle/puzzle/transitions";
import {
  createFleetPuzzleSession,
  type FleetPuzzleSession,
  fillFleetPuzzleSessionLineWater,
  getFleetPuzzleSessionRetractedShipCount,
  paintFleetPuzzleSessionStroke,
  restartFleetPuzzleSession,
  undoFleetPuzzleSession,
} from "@/games/fleet-puzzle/session/session";
import {
  type FleetPuzzleFigureState,
  type FleetPuzzleRetractionCountFlow,
  type FleetPuzzleRetractionCountMove,
  parseFleetPuzzleFigure,
  retractionCountBoard,
  retractionCountOpening,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

export type FleetPuzzleRetractionCountFrame = {
  figure: FleetPuzzleFigureState;
  /** このコマへ進めるのに押したマス。 */
  pressedCell?: number;
  /** このコマへ進めるのに押した数字。 */
  pressedLine?: FleetPuzzleLine;
  clueBandShown: boolean;
};

export type FleetPuzzleRetractionCountFigure = {
  frames: FleetPuzzleRetractionCountFrame[];
  /** コマの間の矢印に添える、手の名前。 */
  steps: string[];
  returnStep?: string;
  retractedShipCount: number;
};

const pressWord = "押す";

function repeat(
  session: FleetPuzzleSession,
  count: number,
  apply: (current: FleetPuzzleSession) => FleetPuzzleSession,
): FleetPuzzleSession {
  return Array.from({ length: count }).reduce<FleetPuzzleSession>(
    (current) => apply(current),
    session,
  );
}

function applyMove(
  session: FleetPuzzleSession,
  move: FleetPuzzleRetractionCountMove,
): FleetPuzzleSession {
  switch (move.type) {
    case "press":
      return repeat(session, move.count ?? 1, (current) =>
        paintFleetPuzzleSessionStroke(
          current,
          createFleetPuzzlePress(move.cellIndex),
          0,
        ),
      );
    case "press-line":
      return fillFleetPuzzleSessionLineWater(session, move.line);
    case "undo":
      return repeat(session, move.count, (current) =>
        undoFleetPuzzleSession(current, 0),
      );
    case "restart":
      return restartFleetPuzzleSession(session);
  }
}

function describeMove(move: FleetPuzzleRetractionCountMove): string {
  switch (move.type) {
    case "press":
      return move.count === undefined || move.count === 1
        ? pressWord
        : `${pressWord}/${move.count}回`;
    case "press-line":
      return `数字を/${pressWord}`;
    case "undo":
      return move.count === 1
        ? PLAY_OPERATION_PHRASES.undo
        : `${PLAY_OPERATION_PHRASES.undo}/${move.count}回`;
    case "restart":
      return PLAY_OPERATION_PHRASES.restart;
  }
}

function toFrame(
  session: FleetPuzzleSession,
  clueBandShown: boolean,
  move?: FleetPuzzleRetractionCountMove,
): FleetPuzzleRetractionCountFrame {
  return {
    clueBandShown,
    figure: { board: session.problem.board, marks: session.puzzleState },
    ...(move?.type === "press" ? { pressedCell: move.cellIndex } : {}),
    ...(move?.type === "press-line" ? { pressedLine: move.line } : {}),
  };
}

export function createFleetPuzzleRetractionCountFigure({
  board: flowBoard = retractionCountBoard,
  moves,
  returnMove,
}: FleetPuzzleRetractionCountFlow): FleetPuzzleRetractionCountFigure {
  const { clueBandShown = false } = flowBoard;
  const { board } = parseFleetPuzzleFigure(flowBoard);
  let session = retractionCountOpening.reduce(
    applyMove,
    createFleetPuzzleSession({ board }, 0),
  );
  const frames = [toFrame(session, clueBandShown)];
  for (const move of moves) {
    session = applyMove(session, move);
    frames.push(toFrame(session, clueBandShown, move));
  }
  if (returnMove !== undefined) {
    session = applyMove(session, returnMove);
  }
  return {
    frames,
    steps: moves.map(describeMove),
    ...(returnMove === undefined
      ? {}
      : { returnStep: describeMove(returnMove) }),
    retractedShipCount: getFleetPuzzleSessionRetractedShipCount(session),
  };
}
