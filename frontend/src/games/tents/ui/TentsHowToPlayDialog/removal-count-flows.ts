import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";
import {
  createTentsSession,
  cycleTentsSessionCell,
  getTentsSessionRemovedTentCount,
  restartTentsSession,
  type TentsSession,
  undoTentsSession,
} from "@/games/tents/session/session";
import {
  parseTentsFigure,
  removalCountAnswerRows,
  removalCountOpening,
  type TentsFigureState,
  type TentsRemovalCountFlow,
  type TentsRemovalCountMove,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";

export type TentsRemovalCountFrame = {
  figure: TentsFigureState;
  /** このコマへ進めるのに押したマス。 */
  pressedCell?: number;
};

export type TentsRemovalCountFigure = {
  frames: TentsRemovalCountFrame[];
  /** コマの間の矢印に添える、手の名前。 */
  steps: string[];
  returnStep?: string;
  removedTentCount: number;
};

const pressWord = "押す";

function repeat(
  session: TentsSession,
  count: number,
  operate: (session: TentsSession) => TentsSession,
): TentsSession {
  return Array.from({ length: count }).reduce<TentsSession>(
    (current) => operate(current),
    session,
  );
}

function applyMove(
  session: TentsSession,
  move: TentsRemovalCountMove,
): TentsSession {
  switch (move.type) {
    case "press":
      return repeat(session, move.count ?? 1, (current) =>
        cycleTentsSessionCell(current, move.cellIndex, "forward", 0),
      );
    case "undo":
      return repeat(session, move.count, undoTentsSession);
    case "restart":
      return restartTentsSession(session);
  }
}

function describeCount(name: string, count: number): string {
  return count === 1 ? name : `${name}/${count}回`;
}

function describeMove(move: TentsRemovalCountMove): string {
  switch (move.type) {
    case "press":
      return describeCount(pressWord, move.count ?? 1);
    case "undo":
      return describeCount(PLAY_OPERATION_PHRASES.undo, move.count);
    case "restart":
      return PLAY_OPERATION_PHRASES.restart;
  }
}

function toFrame(
  session: TentsSession,
  move?: TentsRemovalCountMove,
): TentsRemovalCountFrame {
  return {
    figure: { board: session.problem.board, placements: session.puzzleState },
    ...(move?.type === "press" ? { pressedCell: move.cellIndex } : {}),
  };
}

/** 押している途中のマスで消えたテントは、離れるまで数に入らないので、ほかのマスを押してから数える。 */
function countRemovedTents(session: TentsSession): number {
  const otherCell = session.puzzleState.findIndex(
    (placement, cellIndex) =>
      session.problem.board.squares[cellIndex] === "ground" &&
      cellIndex !== session.editingCell?.cellIndex &&
      placement !== "tent",
  );
  return getTentsSessionRemovedTentCount(
    cycleTentsSessionCell(session, otherCell, "forward", 0),
  );
}

export function createTentsRemovalCountFigure({
  moves,
  returnMove,
}: TentsRemovalCountFlow): TentsRemovalCountFigure {
  const { board } = parseTentsFigure(removalCountAnswerRows);
  const opened = removalCountOpening.reduce(
    applyMove,
    createTentsSession({ board }, 0),
  );
  const frames = [toFrame(opened)];
  let session = opened;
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
    removedTentCount: countRemovedTents(session),
  };
}
