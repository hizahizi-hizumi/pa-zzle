import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import {
  getPackingPuzzleRotationKey,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  figureBoard,
  figurePieceShape,
  filledFigureState,
  flippedFigurePieceShape,
  turnedFigurePieceShape,
  unfinishedFigureState,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";

describe("遊び方の図", () => {
  const boardCases = [
    ["完成の図", filledFigureState, true],
    ["途中の図", unfinishedFigureState, false],
  ] as const;

  test.each(boardCases)("%sが、本番の判定と合うこと", (_, state, expected) => {
    const solved = isPackingPuzzleSolved(figureBoard, state);

    expect(solved).toBe(expected);
  });

  test("回した図は90度回した形で、裏返した図はどう回しても重ならない形であること", () => {
    const turned = rotatePackingPuzzleShape(figurePieceShape, 1);
    const flippedKey = getPackingPuzzleRotationKey(flippedFigurePieceShape);

    expect(turnedFigurePieceShape).toEqual(turned);
    expect(flippedKey).not.toBe(getPackingPuzzleRotationKey(figurePieceShape));
  });
});
