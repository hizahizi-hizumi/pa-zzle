import {
  createMatchstickDigitCell,
  createMatchstickOperatorCell,
  type MatchstickBoard,
  type MatchstickDigitSlot,
} from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  isCorrectMatchstickEquation,
  isMatchstickSolved,
  listMatchstickCharacterCells,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";

function createDigitBoard(
  slots: readonly MatchstickDigitSlot[],
): MatchstickBoard {
  return [createMatchstickDigitCell(slots)];
}

describe("createMatchstickBoard", () => {
  test("マッチ棒で書けない字を拒否すること", () => {
    const act = () => createMatchstickBoard("2×3=6");

    expect(act).toThrow(RangeError);
  });
});

describe("readMatchstickEquation", () => {
  const equations = ["0123456789", "1+2-3=4"] as const;

  test.each(equations)("ふつうの形で書いた %s を読むこと", (written) => {
    const equation = readMatchstickEquation(createMatchstickBoard(written));

    expect(equation).toBe(written);
  });

  const variantCases = [
    [
      "上の棒が無い6",
      ["upper-left", "middle", "lower-left", "lower-right", "bottom"],
      "6",
    ],
    [
      "下の棒が無い9",
      ["top", "upper-left", "upper-right", "middle", "lower-right"],
      "9",
    ],
    [
      "左上に棒がある7",
      ["top", "upper-left", "upper-right", "lower-right"],
      "7",
    ],
    ["左側の2本の1", ["upper-left", "lower-left"], "1"],
  ] as const;

  test.each(variantCases)("%sを、同じ数字と読むこと", (_, slots, digit) => {
    const equation = readMatchstickEquation(createDigitBoard(slots));

    expect(equation).toBe(digit);
  });

  const unreadableCases: readonly (readonly [string, MatchstickBoard])[] = [
    ["数字に見えない", createDigitBoard(["top", "middle"])],
    ["棒の無い数字", createDigitBoard([])],
    ["棒の無い記号", [createMatchstickOperatorCell([])]],
  ];

  test.each(unreadableCases)(
    "%s字がある盤面では、null を返すこと",
    (_, unreadable) => {
      const equation = readMatchstickEquation([
        ...createMatchstickBoard("1+"),
        ...unreadable,
      ]);

      expect(equation).toBeNull();
    },
  );
});

describe("isCorrectMatchstickEquation", () => {
  const cases = [
    ["足し算と引き算が合う", "12+7-9=10", true],
    ["「＝」の左が1つの数", "10=12-2", true],
    ["両辺が負の数", "1-4=6-9", true],
    ["両辺が合わない", "9-2=8", false],
    ["「＝」が無い", "9-2+7", false],
    ["「＝」が2つある", "3=3=3", false],
    ["0で始まる2けたの数がある", "05+3=8", false],
    ["記号が続く", "1+-1=0", false],
    ["片方の辺が空", "=0", false],
  ] as const;

  test.each(cases)("%s式を見分けること", (_, equation, expected) => {
    const correct = isCorrectMatchstickEquation(equation);

    expect(correct).toBe(expected);
  });
});

describe("isMatchstickSolved", () => {
  test("少し違う形の数字が入っていても、計算の合う式なら認めること", () => {
    const sevenWithUpperLeft = createDigitBoard([
      "top",
      "upper-left",
      "upper-right",
      "lower-right",
    ]);

    const solved = isMatchstickSolved([
      ...sevenWithUpperLeft,
      ...createMatchstickBoard("-1=6"),
    ]);

    expect(solved).toBe(true);
  });

  test("読めない字がある盤面を認めないこと", () => {
    const solved = isMatchstickSolved([
      ...createDigitBoard(["top"]),
      ...createMatchstickBoard("-1=6"),
    ]);

    expect(solved).toBe(false);
  });
});

describe("listMatchstickCharacterCells", () => {
  const characters = [..."0123456789+-="];

  test.each(characters)(
    "%s と読む形を、ふつうの形から並べること",
    (character) => {
      const cells = listMatchstickCharacterCells(character);

      const readings = cells.map((cell) => readMatchstickEquation([cell]));
      expect(cells[0]).toEqual(createMatchstickBoard(character)[0]);
      expect(new Set(readings)).toEqual(new Set([character]));
    },
  );
});
