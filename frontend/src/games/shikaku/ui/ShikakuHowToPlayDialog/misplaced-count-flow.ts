import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  createShikakuSession,
  drawShikakuSessionRectangle,
  getShikakuSessionResult,
  removeShikakuSessionRectangle,
  type ShikakuSession,
  undoShikakuSession,
} from "@/games/shikaku/session/session";
import {
  misplacedCountBoard,
  misplacedCountOpening,
  misplacedCountRest,
  type ShikakuMisplacedCountFlow,
  type ShikakuMisplacedCountMove,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";

export type ShikakuMisplacedCountFrame = {
  rectangles: readonly ShikakuDrawnRectangle[];
  /** このコマへ進めるのに押したマス。 */
  pressedCell: number | null;
};

export type ShikakuMisplacedCountFigure = {
  frames: readonly ShikakuMisplacedCountFrame[];
  /** コマの間の矢印に添える、手の名前。 */
  steps: readonly string[];
  misplacedCount: number;
};

function applyMove(
  session: ShikakuSession,
  move: ShikakuMisplacedCountMove,
): ShikakuSession {
  switch (move.type) {
    case "draw":
      return drawShikakuSessionRectangle(session, move.rectangle, 0);
    case "press":
      return removeShikakuSessionRectangle(session, move.cell);
    case "undo":
      return undoShikakuSession(session);
  }
}

/** 回数は途中の盤面では決まらないので、流れの後に盤面を完成させて、本番の session の結果から求める。 */
export function playShikakuMisplacedCountFlow({
  moves,
}: ShikakuMisplacedCountFlow): ShikakuMisplacedCountFigure {
  let session = drawShikakuSessionRectangle(
    createShikakuSession({ board: misplacedCountBoard }, 0),
    misplacedCountOpening,
    0,
  );
  const frames: ShikakuMisplacedCountFrame[] = [
    { rectangles: session.puzzleState, pressedCell: null },
  ];
  for (const move of moves) {
    session = applyMove(session, move);
    frames.push({
      rectangles: session.puzzleState,
      pressedCell: move.type === "press" ? move.cell : null,
    });
  }
  const result = getShikakuSessionResult(
    drawShikakuSessionRectangle(session, misplacedCountRest, 0),
  );
  if (result === null) {
    throw new Error("Shikaku misplaced count flow must end in a cleared board");
  }
  return {
    frames,
    steps: moves.map((move) =>
      move.type === "undo" ? PLAY_OPERATION_PHRASES.undo : move.step,
    ),
    misplacedCount: result.misplacedRectangleCount,
  };
}
