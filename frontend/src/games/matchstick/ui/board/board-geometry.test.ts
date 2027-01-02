import {
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import {
  getBoardFrame,
  getPlacePose,
  listPlacedSticks,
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

    const outside = listPlacedSticks(board).filter(
      ({ pose }) =>
        pose.x < frame.x ||
        pose.x > frame.x + frame.width ||
        pose.y < frame.y ||
        pose.y > frame.y + frame.height,
    );

    expect(outside).toEqual([]);
  });
});

describe("listPlacedSticks", () => {
  test("「＝」の2本を、数字の真ん中の高さから上下に同じだけ離すこと", () => {
    const heights = listPlacedSticks(createMatchstickBoard("=")).map(
      ({ pose }) => pose.y,
    );

    expect(heights).toHaveLength(2);
    expect((heights[0]! + heights[1]!) / 2).toBeCloseTo(1);
    expect(heights[0]).toBeLessThan(1);
  });

  test("「−」の1本を、数字の真ん中の棒と同じ高さに置くこと", () => {
    const board = createMatchstickBoard("8-");
    const middle = getPlacePose(board, {
      cellIndex: 0,
      slot: matchstickDigitSlots.indexOf("middle"),
    });

    const minus = listPlacedSticks(board).at(-1);

    expect(minus?.place).toEqual({
      cellIndex: 1,
      slot: matchstickOperatorSlots.indexOf("center"),
    });
    expect(minus?.pose.y).toBe(middle.y);
  });
});
