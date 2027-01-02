import {
  countMissingMatchsticks,
  createMatchstickOperatorCell,
  hasSameMatchsticks,
  listMatchstickOpenPlaces,
  listMatchstickSticks,
  listPlacedMatchsticks,
  matchstickDigitSlots,
  matchstickOperatorSlots,
  settleMatchsticks,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";

const emptyOperator = [createMatchstickOperatorCell([])];
const equalsWithoutUpperStick = [createMatchstickOperatorCell(["parallel"])];

function nameSlots(
  slots: readonly string[],
  places: readonly { slot: number }[],
): (string | undefined)[] {
  return places.map(({ slot }) => slots[slot]);
}

describe("listMatchstickSticks", () => {
  test("数字の字では、ある棒を全部返すこと", () => {
    const sticks = listMatchstickSticks(createMatchstickBoard("7"));

    expect(nameSlots(matchstickDigitSlots, sticks)).toEqual([
      "top",
      "upper-right",
      "lower-right",
    ]);
  });

  const operatorCases = [
    ["「−」は横の棒", createMatchstickBoard("-"), ["center"]],
    ["「＋」は縦の棒だけ", createMatchstickBoard("+"), ["vertical"]],
    ["「＝」は2本とも", createMatchstickBoard("="), ["center", "parallel"]],
    ["棒の無い字は何も", emptyOperator, []],
  ] as const;

  test.each(operatorCases)("記号の字の、%s返すこと", (_, board, expected) => {
    const sticks = listMatchstickSticks(board);

    expect(nameSlots(matchstickOperatorSlots, sticks)).toEqual(expected);
  });
});

describe("listMatchstickOpenPlaces", () => {
  test("数字の字では、空いた場所を全部返すこと", () => {
    const places = listMatchstickOpenPlaces(createMatchstickBoard("6"));

    expect(nameSlots(matchstickDigitSlots, places)).toEqual(["upper-right"]);
  });

  const operatorCases = [
    [
      "「−」は「＝」と「＋」になる場所",
      createMatchstickBoard("-"),
      ["parallel", "vertical"],
    ],
    ["「＋」は何も", createMatchstickBoard("+"), []],
    ["「＝」は何も", createMatchstickBoard("="), []],
    ["棒の無い字は横の場所だけ", emptyOperator, ["center"]],
    [
      "「＝」の上の棒を持ち上げた字は、上の棒の場所と「＋」になる場所",
      equalsWithoutUpperStick,
      ["center", "vertical"],
    ],
  ] as const;

  test.each(operatorCases)("記号の字の、%s返すこと", (_, board, expected) => {
    const places = listMatchstickOpenPlaces(board);

    expect(nameSlots(matchstickOperatorSlots, places)).toEqual(expected);
  });
});

describe("listPlacedMatchsticks", () => {
  test("「＋」の横の棒のように持てない棒も含めて、ある棒を全部返すこと", () => {
    const placed = listPlacedMatchsticks(createMatchstickBoard("+"));

    expect(nameSlots(matchstickOperatorSlots, placed)).toEqual([
      "center",
      "vertical",
    ]);
  });
});

describe("settleMatchsticks", () => {
  test("「＝」の下の棒だけが残った字を、「−」と同じ並びに直すこと", () => {
    const settled = settleMatchsticks(equalsWithoutUpperStick);

    expect(settled).toEqual(createMatchstickBoard("-"));
  });
});

describe("countMissingMatchsticks", () => {
  const cases = [
    ["3から5", "3", "5", 1],
    ["「＋」から「＝」", "+", "=", 1],
    ["「−」から「＋」", "-", "+", 0],
    ["同じ字", "8", "8", 0],
  ] as const;

  test.each(cases)(
    "%sへ変えたときに無くなる棒を数えること",
    (_, from, to, expected) => {
      const count = countMissingMatchsticks(
        createMatchstickBoard(from),
        createMatchstickBoard(to),
      );

      expect(count).toBe(expected);
    },
  );
});

describe("hasSameMatchsticks", () => {
  const cases = [
    ["同じ並び", "1+2=3", true],
    ["1字だけ違う並び", "1+2=2", false],
  ] as const;

  test.each(cases)("%sを見分けること", (_, equation, expected) => {
    const same = hasSameMatchsticks(
      createMatchstickBoard("1+2=3"),
      createMatchstickBoard(equation),
    );

    expect(same).toBe(expected);
  });
});
