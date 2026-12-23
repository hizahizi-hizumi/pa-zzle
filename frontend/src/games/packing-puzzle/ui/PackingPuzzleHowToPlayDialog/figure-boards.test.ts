import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import { getPackingPuzzleRotationKey } from "@/games/packing-puzzle/puzzle/shape";
import {
  completionRuleExample,
  goalFigure,
  placementRuleExamples,
  turnRuleExamples,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";

const ruleExamples = [
  completionRuleExample,
  ...placementRuleExamples,
  ...turnRuleExamples,
];

describe("遊び方の盤面", () => {
  test("ゴールの盤面が、本番の判定で完成していること", () => {
    const { board, solution } = goalFigure;

    const solved = isPackingPuzzleSolved(board, solution);

    expect(solved).toBe(true);
  });

  test("ゴールの盤面で、回して重なる形のピースを使わないこと", () => {
    const keys = goalFigure.board.pieces.map(getPackingPuzzleRotationKey);

    expect(new Set(keys).size).toBe(keys.length);
  });

  test("ルールの例は、始めはどれも完成していないこと", () => {
    const solved = ruleExamples.map(({ board, state }) =>
      isPackingPuzzleSolved(board, state),
    );

    expect(solved).toEqual(ruleExamples.map(() => false));
  });
});
