import {
  getPlacedTangramPolygon,
  type TangramBoard,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  parseTangramOutline,
  parseTangramState,
} from "@/games/tangram/puzzle/notation";
import {
  getTangramPolygonCenter,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";

/** `handPieces` は手元に置き場所のあるピース。`action` は、例が見せる手で、手がかりで示す。 */
export type TangramHowToPlayExample = {
  board: TangramBoard;
  state: TangramState;
  handPieces: readonly number[];
  action: TangramAction;
};

const [mediumIndex, parallelogramIndex] = [2, 3] as const;

const catBoard: TangramBoard = {
  outline: parseTangramOutline("0,0 1,1 2,0 2,2 1,3 2,4 4,4 5,3 5,5 4,6 0,6"),
};
const catSolution = parseTangramState(
  "3@2,4 1@2,4 1@4,4 3f@4,6 1@1,1 3@1,1 7@1,1",
);

/** 向きをそろえる手と運ぶ手の両方を見せるよう、何枚かは答えと違う向きから始める。 */
export const goalFigure = {
  board: catBoard,
  state: parseTangramState("2 1 0 1 1 3 6"),
  solution: catSolution,
  handPieces: [...tangramPieces.keys()],
} as const;

/** 大きい三角形2枚分の正方形。 */
const squareBoard: TangramBoard = {
  outline: parseTangramOutline("0,0 2r,0 2r,2r 0,2r"),
};

function drop(solution: TangramState, pieceIndex: number): TangramAction {
  return {
    type: "drop",
    pieceIndex,
    center: getTangramPolygonCenter(
      getPlacedTangramPolygon(solution, pieceIndex)!,
    ),
  };
}

export const completionRuleExample: TangramHowToPlayExample = {
  board: catBoard,
  state: catSolution.with(mediumIndex, {
    ...catSolution[mediumIndex]!,
    position: null,
  }),
  handPieces: [mediumIndex],
  action: drop(catSolution, mediumIndex),
};

const halfFilled = parseTangramState("0@0,0 0 0 0 0 0 0");

export const placementRuleExample: TangramHowToPlayExample = {
  board: squareBoard,
  state: halfFilled.with(1, { turn: 4, flipped: false, position: null }),
  handPieces: [1],
  action: drop(parseTangramState("0 4@2r,2r 0 0 0 0 0"), 1),
};

export const turnOperationExample: TangramHowToPlayExample = {
  board: squareBoard,
  state: parseTangramState("0 0 0 0 0 0 0"),
  handPieces: [mediumIndex],
  action: { type: "tap", pieceIndex: mediumIndex },
};

export const flipOperationExample: TangramHowToPlayExample = {
  board: squareBoard,
  state: parseTangramState("0 0 0 0 0 0 0"),
  handPieces: [parallelogramIndex],
  action: { type: "flip", pieceIndex: parallelogramIndex },
};

const mediumAtCorner = parseTangramState("0 0 7@0,0 0 0 0 0");

export const placeOperationExample: TangramHowToPlayExample = {
  board: squareBoard,
  state: mediumAtCorner.with(mediumIndex, {
    ...mediumAtCorner[mediumIndex]!,
    position: null,
  }),
  handPieces: [mediumIndex],
  action: drop(mediumAtCorner, mediumIndex),
};

export const returnOperationExample: TangramHowToPlayExample = {
  board: squareBoard,
  state: mediumAtCorner,
  handPieces: [mediumIndex],
  action: { type: "tap", pieceIndex: mediumIndex },
};
