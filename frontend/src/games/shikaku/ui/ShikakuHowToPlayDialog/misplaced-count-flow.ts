import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import {
  countShikakuMisplacedRectangles,
  createShikakuSession,
  drawShikakuSessionRectangle,
  removeShikakuSessionRectangle,
  type ShikakuSession,
} from "@/games/shikaku/session/session";
import {
  misplacedCountBoard,
  misplacedCountOpening,
  type ShikakuMisplacedCountFlow,
  type ShikakuMisplacedCountMove,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";

export type ShikakuMisplacedCountFrame = {
  board: ShikakuBoard;
  rectangles: readonly ShikakuDrawnRectangle[];
  /** このコマへ進めるのに、押したマスか引いた四角。 */
  operatedArea: ShikakuRectangle | null;
};

export type ShikakuMisplacedCountFigure = {
  frames: readonly ShikakuMisplacedCountFrame[];
  misplacedCount: number;
};

function applyMove(
  session: ShikakuSession,
  move: ShikakuMisplacedCountMove,
): ShikakuSession {
  return move.type === "draw"
    ? drawShikakuSessionRectangle(session, move.rectangle, 0)
    : removeShikakuSessionRectangle(session, move.cell);
}

function getOperatedArea(move: ShikakuMisplacedCountMove): ShikakuRectangle {
  if (move.type === "draw") {
    return move.rectangle;
  }
  const { columns } = misplacedCountBoard;
  return {
    top: Math.floor(move.cell / columns),
    left: move.cell % columns,
    height: 1,
    width: 1,
  };
}

/** 数え方を、本番の session に手を当てて求める。 */
export function playShikakuMisplacedCountFlow({
  move,
  returnMove,
}: ShikakuMisplacedCountFlow): ShikakuMisplacedCountFigure {
  const opened = misplacedCountOpening.reduce(
    (session, rectangle) => drawShikakuSessionRectangle(session, rectangle, 0),
    createShikakuSession({ board: misplacedCountBoard }, 0),
  );
  const moved = applyMove(opened, move);
  const ended = returnMove === undefined ? moved : applyMove(moved, returnMove);
  return {
    frames: [
      {
        board: misplacedCountBoard,
        rectangles: opened.puzzleState,
        operatedArea: null,
      },
      {
        board: misplacedCountBoard,
        rectangles: moved.puzzleState,
        operatedArea: getOperatedArea(move),
      },
    ],
    misplacedCount: countShikakuMisplacedRectangles(ended),
  };
}
