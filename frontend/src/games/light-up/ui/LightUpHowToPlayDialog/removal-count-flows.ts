import {
  createLightUpSession,
  getLightUpSessionRemovedBulbCount,
  type LightUpSession,
  placeLightUpSessionCell,
  pressLightUpSessionCell,
  restartLightUpSession,
  undoLightUpSession,
} from "@/games/light-up/session/session";
import {
  type LightUpFigureState,
  type LightUpRemovalCountFlow,
  type LightUpRemovalCountMove,
  parseLightUpFigure,
  removalCountOpening,
  removalCountRows,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

export type LightUpRemovalCountFrame = {
  figure: LightUpFigureState;
  /** このコマへ進めるのに押した床。 */
  pressedCell?: number;
};

export type LightUpRemovalCountFigure = {
  frames: LightUpRemovalCountFrame[];
  /** コマの間の矢印に添える、手の名前。 */
  steps: string[];
  returnStep?: string;
  removedBulbCount: number;
};

function openFlow(): LightUpSession {
  const { markedCell, bulbCell } = removalCountOpening;
  const marked = placeLightUpSessionCell(
    createLightUpSession(parseLightUpFigure(removalCountRows), 0),
    markedCell,
    "mark",
    0,
  );
  return pressLightUpSessionCell(marked, bulbCell, "primary", 0);
}

function applyMove(
  session: LightUpSession,
  move: LightUpRemovalCountMove,
): LightUpSession {
  switch (move.type) {
    case "press":
      return pressLightUpSessionCell(session, move.cellIndex, "primary", 0);
    case "undo":
      return Array.from({ length: move.count }).reduce<LightUpSession>(
        (current) => undoLightUpSession(current),
        session,
      );
    case "restart":
      return restartLightUpSession(session);
  }
}

function describeMove(move: LightUpRemovalCountMove): string {
  switch (move.type) {
    case "press":
      return "押す";
    case "undo":
      return move.count === 1
        ? PLAY_OPERATION_PHRASES.undo
        : `${PLAY_OPERATION_PHRASES.undo}/${move.count}回`;
    case "restart":
      return PLAY_OPERATION_PHRASES.restart;
  }
}

function toFrame(
  session: LightUpSession,
  move?: LightUpRemovalCountMove,
): LightUpRemovalCountFrame {
  return {
    figure: { board: session.problem.board, placements: session.puzzleState },
    ...(move?.type === "press" ? { pressedCell: move.cellIndex } : {}),
  };
}

export function createLightUpRemovalCountFigure({
  moves,
  returnMove,
}: LightUpRemovalCountFlow): LightUpRemovalCountFigure {
  let session = openFlow();
  const frames = [toFrame(session)];
  for (const move of moves) {
    session = applyMove(session, move);
    frames.push(toFrame(session, move));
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
    removedBulbCount: getLightUpSessionRemovedBulbCount(session),
  };
}
