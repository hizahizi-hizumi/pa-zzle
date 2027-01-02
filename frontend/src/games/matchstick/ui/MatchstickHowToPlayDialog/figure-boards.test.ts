import { hasSameMatchsticks } from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  isMatchstickSolved,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import { countRemainingMatchstickMoves } from "@/games/matchstick/puzzle/moves";
import {
  equalsExample,
  goalExample,
  incompleteExamples,
  limitExample,
  listSolvingFigures,
  moveExample,
  plainDigitBoards,
  plusExample,
  replaceExample,
  variantDigitFigures,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";

describe("listSolvingFigures", () => {
  const examples = [
    ["ゴール", goalExample],
    ["決められた本数", limitExample],
    ["「＋」に変わる", plusExample],
    ["「＝」の場所が変わる", equalsExample],
    ["棒の動かし方", moveExample],
    ["置き直し", replaceExample],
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

describe("replaceExample", () => {
  test("本数を使い切って、正しい式になっていない盤面から始めること", () => {
    const { puzzle, firstBoard } = replaceExample;

    const remaining = countRemainingMatchstickMoves(puzzle, firstBoard);
    const solved = isMatchstickSolved(firstBoard);

    expect(remaining).toBe(0);
    expect(solved).toBe(false);
  });
});

describe("incompleteExamples", () => {
  test.each(incompleteExamples)(
    "$reason と見せる形を、本番の判定でも完成にしないこと",
    ({ example }) => {
      const solved = isMatchstickSolved(example.firstBoard);

      expect(solved).toBe(false);
    },
  );
});

describe("plainDigitBoards", () => {
  test("0から9までを、ふつうの形で順に並べること", () => {
    const read = plainDigitBoards.map(readMatchstickEquation).join("");

    expect(read).toBe("0123456789");
  });
});

describe("variantDigitFigures", () => {
  test.each(variantDigitFigures)(
    "$digit のもう1つの形を、ふつうの形と違う形で見せ、同じ数字と読むこと",
    ({ digit, board }) => {
      const read = readMatchstickEquation(board);
      const plain = hasSameMatchsticks(board, createMatchstickBoard(digit));

      expect(read).toBe(digit);
      expect(plain).toBe(false);
    },
  );
});
