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

/** `handPieces` は例に出すピース。どれも手元に置き場所がある。`action` は、例が見せる手で、手がかりで示す。 */
export type TangramHowToPlayExample = {
  board: TangramBoard;
  state: TangramState;
  handPieces: readonly number[];
  action: TangramAction;
};

const largeIndex = 0;
const [mediumIndex, parallelogramIndex, squareIndex, ...smallIndexes] = [
  2, 3, 4, 5, 6,
] as const;

function drop(solution: TangramState, pieceIndex: number): TangramAction {
  return {
    type: "drop",
    pieceIndex,
    center: getTangramPolygonCenter(
      getPlacedTangramPolygon(solution, pieceIndex)!,
    ),
  };
}

/** 帆を張った舟。問題として出ることの無い、どのレベルにも分類されない影にする。 */
const boatBoard: TangramBoard = {
  outline: parseTangramOutline("3r,0 5r,2r 4r,3r 1r,3r 0,2r 1r,2r"),
};
const boatSolution = parseTangramState(
  "4@3r,2r 6@3r,2r 4@1r,3r 0f@5r,2r 0@2r,2r 4@2r,3r 0@3r,2r",
);

/** 向きをそろえる手と運ぶ手の両方を見せるよう、何枚かは答えと違う向きから始める。 */
export const goalFigure = {
  board: boatBoard,
  state: parseTangramState("3 6 3 0 0 2 0"),
  solution: boatSolution,
  handPieces: [...tangramPieces.keys()],
} as const;

export const completionRuleExample: TangramHowToPlayExample = {
  board: boatBoard,
  state: boatSolution.with(mediumIndex, {
    ...boatSolution[mediumIndex]!,
    position: null,
  }),
  handPieces: [...tangramPieces.keys()],
  action: drop(boatSolution, mediumIndex),
};

/** 7枚には足りない広さの影。問題の影と同じになることは無い。 */
const stripBoard: TangramBoard = {
  outline: parseTangramOutline("0,0 2r,0 2r,1r 0,1r"),
};
/** 小さい三角形2枚の間に、中くらいの三角形の形のすき間が空く。 */
const triangleGap = parseTangramState("0 0 0 0 0 0@0,0 2@2r,0");
/** 同じ2枚の間に、平行四辺形の形のすき間が空く。 */
const parallelogramGap = parseTangramState("0 0 0 0 0 6@0,1r 2@2r,0");

const mediumInGap = parseTangramState("0 0 0@1r,0 0 0 0@0,0 2@2r,0");

const triangleGapExample: TangramHowToPlayExample = {
  board: stripBoard,
  state: triangleGap,
  handPieces: [mediumIndex, ...smallIndexes],
  action: drop(mediumInGap, mediumIndex),
};

const allInHand = parseTangramState("0 0 0 0 0 0 0");
const largeTurnedUp = parseTangramState("1 0 0 0 0 0 0");

/** 手元の大きい三角形が中に収まる影と、三角形と同じ広さでも、どの向きでも収まらない影の対。 */
export const insideRuleExamples: readonly [
  fitting: TangramHowToPlayExample,
  sticksOut: TangramHowToPlayExample,
] = [
  {
    board: { outline: parseTangramOutline("0,0 4,0 4,2 0,2") },
    state: largeTurnedUp,
    handPieces: [largeIndex],
    action: drop(parseTangramState("1@2,0 0 0 0 0 0 0"), largeIndex),
  },
  {
    board: { outline: parseTangramOutline("0,0 2,0 2,2 0,2") },
    state: largeTurnedUp,
    handPieces: [largeIndex],
    action: drop(parseTangramState("1@1,0 0 0 0 0 0 0"), largeIndex),
  },
];

/** 同じ影に同じ広さのすき間が空いていて、すき間の形だけが違う対。 */
export const overlapRuleExamples: readonly [
  fitting: TangramHowToPlayExample,
  overlapping: TangramHowToPlayExample,
] = [triangleGapExample, { ...triangleGapExample, state: parallelogramGap }];

export const turnOperationExample: TangramHowToPlayExample = {
  ...triangleGapExample,
  state: triangleGap.with(mediumIndex, {
    turn: 7,
    flipped: false,
    position: null,
  }),
  action: { type: "tap", pieceIndex: mediumIndex },
};

const trapezoidFilled = parseTangramState("0 0 4@1r,1r 0f@3r,0 0 0 0");

export const flipOperationExample: TangramHowToPlayExample = {
  board: { outline: parseTangramOutline("0,0 3r,0 2r,1r 1r,1r") },
  state: trapezoidFilled.with(parallelogramIndex, {
    turn: 0,
    flipped: false,
    position: null,
  }),
  handPieces: [mediumIndex, parallelogramIndex],
  action: { type: "flip", pieceIndex: parallelogramIndex },
};

export const placeOperationExample = triangleGapExample;

const wideBoard: TangramBoard = {
  outline: parseTangramOutline("0,0 3r,0 3r,2r 0,2r"),
};

const squareInHand: Omit<TangramHowToPlayExample, "action"> = {
  board: wideBoard,
  state: allInHand,
  handPieces: [squareIndex],
};

/** 影の角に合わせる所と、近くに角の無い縁の途中へ運ぶ対。 */
export const snapOperationExamples: readonly [
  atCorner: TangramHowToPlayExample,
  alongSide: TangramHowToPlayExample,
] = [
  {
    ...squareInHand,
    action: drop(parseTangramState("0 0 0 0 0@0,1r 0 0"), squareIndex),
  },
  {
    ...squareInHand,
    action: drop(parseTangramState("0 0 0 0 0@1r,1r 0 0"), squareIndex),
  },
];

export const moveOperationExample: TangramHowToPlayExample = {
  ...squareInHand,
  state: parseTangramState("0 0 0 0 0@0,0 0 0"),
  action: drop(parseTangramState("0 0 0 0 0@2r,1r 0 0"), squareIndex),
};

export const returnOperationExample: TangramHowToPlayExample = {
  ...triangleGapExample,
  state: mediumInGap,
  action: { type: "tap", pieceIndex: mediumIndex },
};
