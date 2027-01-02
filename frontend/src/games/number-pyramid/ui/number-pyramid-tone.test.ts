import { numberPyramidGroundDesign } from "@/games/number-pyramid/ui/number-pyramid-ground-design";
import { numberPyramidTone } from "@/games/number-pyramid/ui/number-pyramid-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(numberPyramidGroundDesign);
const ground = "var(--play-ground-color)";
const cut = "var(--play-ground-cut)";
const selected = "var(--play-selected)";

describe("数字ピラミッドの色", () => {
  const readableCases = [
    ["メモを背景", "var(--play-memo)", ground, 4],
    ["メモを背景の濃い側", "var(--play-memo)", cut, 4],
    ["メモを選んだ面", numberPyramidTone.memoOnSelected, selected, 4],
    [
      "入れた数と足し算で埋まった数を選んだ面",
      "var(--play-own-on-selected)",
      selected,
      3,
    ],
    ["足し算で埋まった数を背景", numberPyramidTone.sum, ground, 3],
    ["足し算で埋まった数を背景の濃い側", numberPyramidTone.sum, cut, 3],
    ["合わない数を背景の濃い側", "var(--play-wrong)", cut, 3],
    ["合わない数を選んだ面", numberPyramidTone.wrongOnSelected, selected, 3],
  ] as const;

  test.each(readableCases)("%sの上で読めること", (_, text, face, minimum) => {
    const contrast = getContrastRatio(text, face);

    expect(contrast).toBeGreaterThanOrEqual(minimum);
  });
});
