import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";
import {
  createTentsSession,
  getTentsSessionRemovedTentCount,
  placeTentsSessionCell,
  pressTentsSessionCell,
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
  pressedCells: readonly number[];
};

export type TentsRemovalCountFigure = {
  frames: TentsRemovalCountFrame[];
  /** コマの間の矢印に添える、手の名前。 */
  steps: string[];
  /** 最後のコマで、プレイ画面に出ている数。 */
  removedTentCount: number;
};

const pressWord = "押す";

function applyMove(
  session: TentsSession,
  move: TentsRemovalCountMove,
): TentsSession {
  switch (move.type) {
    case "press":
      return move.cellIndices.reduce(
        (current, cellIndex) =>
          pressTentsSessionCell(current, cellIndex, "primary", 0),
        session,
      );
    case "undo":
      return Array.from({ length: move.count }).reduce<TentsSession>(
        (current) => undoTentsSession(current),
        session,
      );
    case "restart":
      return restartTentsSession(session);
  }
}

function describeMove(move: TentsRemovalCountMove): string {
  switch (move.type) {
    case "press":
      return move.cellIndices.length === 1
        ? pressWord
        : `${move.cellIndices.length}マス/${pressWord}`;
    case "undo":
      return `${PLAY_OPERATION_PHRASES.undo}/${move.count}回`;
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
    pressedCells: move?.type === "press" ? move.cellIndices : [],
  };
}

export function createTentsRemovalCountFigure({
  moves,
}: TentsRemovalCountFlow): TentsRemovalCountFigure {
  const { board } = parseTentsFigure(removalCountAnswerRows);
  const { grassCellIndex, tentCellIndex } = removalCountOpening;
  const opened = placeTentsSessionCell(
    placeTentsSessionCell(
      createTentsSession({ board }, 0),
      grassCellIndex,
      "grass",
      0,
    ),
    tentCellIndex,
    "tent",
    0,
  );
  const frames = [toFrame(opened)];
  let session = opened;
  for (const move of moves) {
    session = applyMove(session, move);
    frames.push(toFrame(session, move));
  }
  return {
    frames,
    steps: moves.map(describeMove),
    removedTentCount: getTentsSessionRemovedTentCount(session),
  };
}
