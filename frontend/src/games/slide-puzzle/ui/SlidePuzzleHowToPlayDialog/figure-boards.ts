import {
  applySlidePuzzleSlide,
  getSlidePuzzleSlide,
} from "@/games/slide-puzzle/puzzle/rules";
import {
  createSolvedSlidePuzzleBoard,
  type SlidePuzzleBoard,
  type SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import type {
  SlidePuzzleHintedExample,
  SlidePuzzleHowToPlayExample,
} from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/example-board";

const solvedBoard = createSolvedSlidePuzzleBoard(3);

export const goalFigure = {
  start: [2, 3, 6, 0, 1, 5, 4, 7, 8],
  tappedTiles: [5, 6, 2, 4, 8],
} as const satisfies {
  start: SlidePuzzleBoard;
  tappedTiles: readonly SlidePuzzleTile[];
};

const lineBoard: SlidePuzzleBoard = [5, 1, 3, 2, 8, 6, 0, 4, 7];

export const lineRuleExample: SlidePuzzleHowToPlayExample = {
  board: lineBoard,
  hintTiles: [2],
};

const carryBoard: SlidePuzzleBoard = [4, 1, 0, 7, 2, 3, 8, 5, 6];

export const carryRuleExamples = [
  { board: carryBoard, hintTiles: [1] },
  { board: carryBoard, hintTiles: [4] },
] as const satisfies readonly [
  SlidePuzzleHintedExample,
  SlidePuzzleHintedExample,
];

export const solvedRuleExamples = [
  { board: solvedBoard, hintTiles: [] },
  { board: [0, 1, 2, 3, 4, 5, 6, 7, 8], hintTiles: [] },
] as const satisfies readonly [
  SlidePuzzleHowToPlayExample,
  SlidePuzzleHowToPlayExample,
];

export const tapOperationExample: SlidePuzzleHowToPlayExample = {
  board: [1, 2, 3, 4, 0, 6, 7, 5, 8],
  hintTiles: [5, 8],
};

export type SlidePuzzleFlowFrame = {
  board: SlidePuzzleBoard;
  tappedTile: SlidePuzzleTile | null;
};

export type SlidePuzzleMoveCountFlow = {
  frames: readonly [SlidePuzzleFlowFrame, SlidePuzzleFlowFrame];
  movedTileCount: number;
};

function createMoveCountFlow(
  board: SlidePuzzleBoard,
  tappedTile: SlidePuzzleTile,
): SlidePuzzleMoveCountFlow {
  const slide = getSlidePuzzleSlide(board, board.indexOf(tappedTile));
  if (slide === null) {
    throw new Error(`Tile ${tappedTile} does not slide`);
  }
  return {
    frames: [
      { board, tappedTile },
      { board: applySlidePuzzleSlide(board, slide), tappedTile: null },
    ],
    movedTileCount: slide.movedTileIndices.length,
  };
}

const moveCountBoard: SlidePuzzleBoard = [1, 0, 3, 4, 2, 6, 7, 5, 8];

export const moveCountFlows = {
  adjacent: createMoveCountFlow(moveCountBoard, 2),
  distant: createMoveCountFlow(moveCountBoard, 5),
} as const;
