import {
  getHakoiriMusumeCell,
  getHakoiriMusumeCellPosition,
  type HakoiriMusumeLayout,
  type HakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/board";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import {
  createHakoiriMusumeSession,
  moveHakoiriMusumeSessionPiece,
  undoHakoiriMusumeSession,
} from "@/games/hakoiri-musume/session/session";
import {
  type HakoiriMusumeExampleStep,
  parseFigureBoard,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";

export type HakoiriMusumeMoveCountStep =
  | (HakoiriMusumeExampleStep & { kind: "move" })
  | { kind: "undo" };

/** `operatedPieceIndex` は、このコマから次のコマへ動かす駒。 */
export type HakoiriMusumeMoveCountFrame = {
  pieces: readonly HakoiriMusumePiece[];
  operatedPieceIndex: number | null;
};

export type HakoiriMusumeMoveCountFlow = {
  steps: readonly HakoiriMusumeMoveCountStep[];
  frames: readonly HakoiriMusumeMoveCountFrame[];
  moveCount: number;
};

/** 手数は本番の session に数えさせるので、問題として成り立つ盤面を使い、壁で仕切った左上だけを図に見せる。 */
const flowProblem = parseFigureBoard(
  "4x5;a..#/bb.#/####/AA../AA..;bottom1-2@3.1",
);

export const moveCountFlowLayout: HakoiriMusumeLayout = {
  columns: 3,
  rows: 2,
  walls: [],
  goals: [],
};

function toFigurePieces({ pieces }: HakoiriMusumeState): HakoiriMusumePiece[] {
  return pieces
    .filter(({ target }) => target === null)
    .map((piece) => ({
      ...piece,
      cell: getHakoiriMusumeCell(
        moveCountFlowLayout,
        getHakoiriMusumeCellPosition(flowProblem.layout, piece.cell),
      ),
    }));
}

function createMoveCountFlow(
  steps: readonly HakoiriMusumeMoveCountStep[],
): HakoiriMusumeMoveCountFlow {
  let session = createHakoiriMusumeSession(flowProblem, 0);
  const states = [session.puzzleState];
  for (const step of steps) {
    session =
      step.kind === "undo"
        ? undoHakoiriMusumeSession(session)
        : moveHakoiriMusumeSessionPiece(
            session,
            step.pieceIndex,
            step.direction,
            0,
          ).session;
    states.push(session.puzzleState);
  }
  return {
    steps,
    frames: states.map((state, index) => {
      const next = steps[index];
      return {
        pieces: toFigurePieces(state),
        operatedPieceIndex: next?.kind === "move" ? next.pieceIndex : null,
      };
    }),
    moveCount: session.moveCount,
  };
}

function move(
  pieceIndex: number,
  direction: HakoiriMusumeDirection,
): HakoiriMusumeMoveCountStep {
  return { kind: "move", pieceIndex, direction };
}

export const moveCountFlows = {
  samePiece: createMoveCountFlow([move(0, "right"), move(0, "right")]),
  otherPiece: createMoveCountFlow([move(0, "right"), move(1, "right")]),
  returned: createMoveCountFlow([move(0, "right"), move(0, "left")]),
  undone: createMoveCountFlow([move(0, "right"), { kind: "undo" }]),
} as const;
