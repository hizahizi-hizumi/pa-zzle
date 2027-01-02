import {
  listPlacedMatchsticks,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import {
  getBoardFrame,
  getPlacePose,
  listEmptyDigitCorners,
  STICK_LENGTH,
} from "@/games/matchstick/ui/board/board-geometry";

/** 左右の余白 14px ずつを除いた、幅 375px の画面の盤の幅。 */
const NARROWEST_BOARD_PX = 375 - 14 * 2;
const SMALLEST_DIGIT_WIDTH_PX = 36;

describe("getBoardFrame", () => {
  const longestEquations = ["12+34=5", "1+2=3+4"] as const;

  test.each(longestEquations)(
    "%s の数字の幅が、いちばん狭い画面でも、押し分けられる大きさになること",
    (equation) => {
      const { width } = getBoardFrame(createMatchstickBoard(equation));
      const digitWidth = NARROWEST_BOARD_PX / width;

      expect(digitWidth).toBeGreaterThanOrEqual(SMALLEST_DIGIT_WIDTH_PX);
    },
  );

  test("どの棒も、中心が外枠の中にあること", () => {
    const board = createMatchstickBoard("88+8=88");
    const frame = getBoardFrame(board);

    const outside = listPlacedMatchsticks(board)
      .map((place) =>
        getPlacePose({ startBoard: board, board, liftedStick: null }, place),
      )
      .filter(
        ({ x, y }) =>
          x < frame.x ||
          x > frame.x + frame.width ||
          y < frame.y ||
          y > frame.y + frame.height,
      );

    expect(outside).toEqual([]);
  });
});

describe("getPlacePose", () => {
  const twoDigitEquation = createMatchstickBoard("88+8=8");
  const upperLeft = matchstickDigitSlots.indexOf("upper-left");
  const upperRight = matchstickDigitSlots.indexOf("upper-right");

  function getX(cellIndex: number, slot: number): number {
    return getPlacePose(
      {
        startBoard: twoDigitEquation,
        board: twoDigitEquation,
        liftedStick: null,
      },
      { cellIndex, slot },
    ).x;
  }

  test("2けたの数の2つの数字の間を、数字と記号の間より狭くすること", () => {
    const digitGap = getX(1, upperLeft) - getX(0, upperRight);
    const operatorLeftEnd = getX(2, 0) - STICK_LENGTH / 2;
    const operatorGap = operatorLeftEnd - getX(1, upperRight);

    expect(digitGap).toBeLessThan(operatorGap);
  });

  const digitMiddleHeight = 1;
  const places = {
    center: matchstickOperatorSlots.indexOf("center"),
    parallel: matchstickOperatorSlots.indexOf("parallel"),
    vertical: matchstickOperatorSlots.indexOf("vertical"),
  };

  function getHeights(
    sign: string,
    liftedSlot: keyof typeof places | null,
    startSign = sign,
  ): Record<keyof typeof places, number> {
    const board = createMatchstickBoard(sign);
    const liftedStick =
      liftedSlot === null ? null : { cellIndex: 0, slot: places[liftedSlot] };
    function getHeight(slot: number): number {
      return getPlacePose(
        { startBoard: createMatchstickBoard(startSign), board, liftedStick },
        { cellIndex: 0, slot },
      ).y;
    }
    return {
      center: getHeight(places.center),
      parallel: getHeight(places.parallel),
      vertical: getHeight(places.vertical),
    };
  }

  test("「−」の棒は数字の真ん中の高さに、「＝」の2本はそこから上下に同じだけ離して置くこと", () => {
    const minus = getHeights("-", null);
    const equals = getHeights("=", null);

    expect(minus.center).toBe(digitMiddleHeight);
    expect(equals.center).toBeLessThan(digitMiddleHeight);
    expect((equals.center + equals.parallel) / 2).toBeCloseTo(
      digitMiddleHeight,
    );
  });

  test("「−」の下に出す置き場所は、「−」との間が「＝」の2本の間と同じであること", () => {
    const minus = getHeights("-", null);
    const equals = getHeights("=", null);

    expect(minus.parallel - minus.center).toBeCloseTo(
      equals.parallel - equals.center,
    );
  });

  test("「＋」から縦の棒を取った後も、もとの場所を縦の棒のあった高さに見せること", () => {
    const plus = getHeights("+", null);
    const minusFromPlus = getHeights("-", null, "+");

    expect(minusFromPlus.vertical).toBe(plus.vertical);
  });

  const liftedCases = [
    ["=", "center"],
    ["=", "parallel"],
    ["+", "vertical"],
  ] as const;

  test.each(liftedCases)(
    "「%s」の %s の棒を持ち上げても、元の場所と残った棒を動かさないこと",
    (sign, slotName) => {
      const before = getHeights(sign, null);
      const after = getHeights(sign, slotName);

      const shown = sign === "=" ? "parallel" : "vertical";
      expect([after.center, after[shown]]).toEqual([
        before.center,
        before[shown],
      ]);
    },
  );
});

describe("listEmptyDigitCorners", () => {
  const one = createMatchstickBoard("1");
  const seven = createMatchstickBoard("7");

  const cornerCases = [
    ["「1」では、左の3つの角を返す", one, one, [0, 1, 2]],
    [
      "始めに「7」だった「1」では、もとの棒に当たる左上を除く",
      one,
      seven,
      [1, 2],
    ],
    ["「8」では、何も返さない", createMatchstickBoard("8"), one, []],
  ] as const;

  test.each(cornerCases)("%sこと", (_, board, startBoard, expectedHeights) => {
    const corners = listEmptyDigitCorners(board, startBoard);

    expect(corners).toEqual(expectedHeights.map((y) => ({ x: 0, y })));
  });
});
