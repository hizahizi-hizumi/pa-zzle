import {
  isMatchstickSolved,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import { countRemainingMatchstickMoves } from "@/games/matchstick/puzzle/moves";
import {
  acceptedDigitFigures,
  changeRuleExample,
  goalExample,
  limitRuleExample,
  listSolvingFigures,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";

describe("listSolvingFigures", () => {
  const examples = [
    ["字の変わり方", changeRuleExample],
    ["決められた本数", limitRuleExample],
    ["ゴール", goalExample],
  ] as const;

  test.each(examples)(
    "%sの例が、決められた本数をちょうど動かして正しい式になること",
    (_, example) => {
      const board = listSolvingFigures(example).at(-1)!.board;

      expect(isMatchstickSolved(board)).toBe(true);
      expect(countRemainingMatchstickMoves(example.puzzle, board)).toBe(0);
    },
  );
});

describe("acceptedDigitFigures", () => {
  test.each(acceptedDigitFigures)(
    "$digit として見せる字を、判定でも同じ数字と読むこと",
    ({ digit, board }) => {
      const read = readMatchstickEquation(board);

      expect(read).toBe(digit);
    },
  );
});
