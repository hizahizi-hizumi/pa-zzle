import {
  getNumberPadGap,
  getNumberPadScrollLeft,
} from "@/games/number-snake/ui/NumberSnakeNumberPad/number-pad-scroll";

/** 幅 300px の欄を 100px 送った所に、幅 40px の数字がある。 */
const view = { scrollLeft: 100, viewWidth: 300, numberWidth: 40 };

describe("getNumberPadScrollLeft", () => {
  const cases = [
    ["左端に全部見えている数字を選ぶと、動かさない", 108, false, 100],
    ["右端に全部見えている数字を選ぶと、動かさない", 352, false, 100],
    ["左端で切れている数字を選ぶと、切れた分だけ送る", 90, false, 82],
    ["右端で切れている数字を選ぶと、切れた分だけ送る", 370, false, 118],
    ["隠れている数字を選ぶと、真ん中に送る", 600, false, 470],
    ["並びが変わっても、隣の数字まで見えていれば、動かさない", 200, true, 100],
    ["並びが変わって、隣の数字が見えなければ、真ん中に送る", 352, true, 222],
  ] as const;

  test.each(cases)("%sこと", (_, numberLeft, numbersChanged, expected) => {
    const scrollLeft = getNumberPadScrollLeft({
      ...view,
      numberLeft,
      numbersChanged,
    });

    expect(scrollLeft).toBe(expected);
  });
});

describe("getNumberPadGap", () => {
  const viewWidths = [288, 343, 361, 398, 608];

  test.each(viewWidths)(
    "幅 %i px の欄で、右の端の数字が途中まで見えること",
    (viewWidth) => {
      const pitch = getNumberPadGap(viewWidth) + 44;
      const lastLeft = 8 + Math.floor((viewWidth - 8) / pitch) * pitch;
      const shownWidth = viewWidth - lastLeft;

      expect(pitch).toBeGreaterThan(44);
      expect(shownWidth).toBeGreaterThan(8);
      expect(shownWidth).toBeLessThan(36);
    },
  );
});
