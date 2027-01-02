import { analyzeMatchstickDifficulty } from "@/games/matchstick/problem/difficulty-analysis";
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
  putBackExample,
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
    ["もとの場所に戻す", putBackExample],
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

describe("手がかりの付いた例とゴールの式", () => {
  test.each([
    goalExample,
    limitExample,
    plusExample,
    equalsExample,
    moveExample,
    replaceExample,
    putBackExample,
  ])("答えが1つだけで、例の終わりの盤面と同じこと: %#", (example) => {
    const analysis = analyzeMatchstickDifficulty(example.puzzle);

    expect(analysis).toMatchObject({
      status: "analyzed",
      answerEquation: readMatchstickEquation(example.answerBoard),
    });
  });
});

describe("外した姿から始める例", () => {
  const cases = [
    ["置き直し", replaceExample],
    ["もとの場所に戻す", putBackExample],
  ] as const;

  test.each(cases)(
    "%sの例は、本数を使い切って、正しい式になっていない盤面から始めること",
    (_, { puzzle, firstBoard }) => {
      const remaining = countRemainingMatchstickMoves(puzzle, firstBoard);
      const solved = isMatchstickSolved(firstBoard);

      expect(remaining).toBe(0);
      expect(solved).toBe(false);
    },
  );
});

describe("incompleteExamples", () => {
  const fixedEquations = ["3=3", "5+3=8"];
  const cases = incompleteExamples.map(
    ({ reason, example }, index) =>
      [reason, example.firstBoard, fixedEquations[index]!] as const,
  );

  test.each(cases)(
    "%s の例は完成にならず、そのわけを直した式なら正しいこと",
    (_, firstBoard, fixedEquation) => {
      const solved = isMatchstickSolved(firstBoard);
      const fixed = isMatchstickSolved(createMatchstickBoard(fixedEquation));

      expect(solved).toBe(false);
      expect(fixed).toBe(true);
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
  test("遊び方の文で挙げる、1・6・7・9を並べること", () => {
    const digits = variantDigitFigures.map(({ digit }) => digit);

    expect(digits).toEqual(["1", "6", "7", "9"]);
  });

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
