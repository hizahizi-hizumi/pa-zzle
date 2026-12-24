import {
  type Make24DigitTyping,
  typeMake24Digit,
} from "@/games/make-24/play/digit-typing";
import {
  emptyMake24Formula,
  type Make24Formula,
} from "@/games/make-24/puzzle/formula";

function typeDigits(numbers: readonly number[], digits: string) {
  let formula: Make24Formula = emptyMake24Formula;
  let typing: Make24DigitTyping | null = null;
  const statuses: string[] = [];
  for (const digit of digits) {
    const typed = typeMake24Digit(numbers, formula, typing, digit);
    statuses.push(typed.status);
    if (typed.status === "typed") {
      ({ formula, typing } = typed);
    }
  }
  return {
    statuses,
    values: formula.tokens.flatMap((token) =>
      token.kind === "number" ? [token.value] : [],
    ),
  };
}

describe("typeMake24Digit", () => {
  test.each([
    ["1けたの数があれば、すぐ入れること", [1, 11, 11, 13], "1", [1]],
    ["続きの数字で2けたの数に入れ替えること", [1, 11, 11, 13], "13", [13]],
    ["1つの値に決まれば、2けたの数をすぐ入れること", [2, 3, 4, 12], "1", [12]],
    [
      "すぐ入れた2けたの数の続きを打っても同じ数のままなこと",
      [2, 3, 4, 12],
      "12",
      [12],
    ],
    [
      "どちらの2けたの数か決まらなければ、続きを待つこと",
      [2, 3, 11, 13],
      "1",
      [],
    ],
    ["待った後の数字で決まる数を入れること", [2, 3, 11, 13], "13", [13]],
    [
      "待った数字に続かない数字を、新しい打ち始めとして読むこと",
      [2, 9, 10, 13],
      "19",
      [9],
    ],
    ["断った後も、入れた数の続きを読むこと", [1, 11, 11, 13], "193", [13]],
  ])("%s", (_, numbers, digits, values) => {
    expect(typeDigits(numbers, digits).values).toEqual(values);
  });

  test.each([
    ["どの数にも無い数字", [2, 3, 11, 13], "4", ["refused"]],
    ["数の後に続く別の数", [2, 3, 11, 13], "23", ["typed", "refused"]],
    [
      "数の後の、まだ決まらない数字",
      [2, 3, 11, 13],
      "21",
      ["typed", "refused"],
    ],
  ])("%s は断ること", (_, numbers, digits, statuses) => {
    expect(typeDigits(numbers, digits).statuses).toEqual(statuses);
  });

  test("式で使った数は選ばないこと", () => {
    const formula: Make24Formula = {
      tokens: [
        { kind: "number", cardIndex: 0, value: 3 },
        { kind: "operator", operator: "add" },
      ],
      caret: 2,
    };

    expect(typeMake24Digit([3, 3, 5, 6], formula, null, "3")).toMatchObject({
      status: "typed",
      formula: { tokens: [{}, {}, { cardIndex: 1 }] },
    });
  });
});
