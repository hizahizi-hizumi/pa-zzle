import {
  getReagentColor,
  getReagentMark,
  getReagentStreamColor,
} from "@/games/water-sort/ui/board/test-tube/reagent";
import { waterSortGroundDesign } from "@/games/water-sort/ui/water-sort-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } = createPlayColorMeter(
  waterSortGroundDesign,
);

const reagentIndexes = Array.from({ length: 12 }, (_, index) => index);

describe("getReagentMark", () => {
  test.each(reagentIndexes)(
    "番号 %i の印を、その液の上ではっきり見せること",
    (index) => {
      const { color } = getReagentMark(index);

      expect(
        getContrastRatio(color, getReagentColor(index)),
      ).toBeGreaterThanOrEqual(4);
    },
  );
});

describe("getReagentColor", () => {
  test.each([
    ["丸と四角い枠", 0, 11],
    ["二つ丸と三角", 10, 1],
    ["四角と半円", 2, 7],
    ["二本線とひし形", 6, 3],
    ["十字と砂時計", 4, 9],
    ["逆三角と輪", 8, 5],
  ] as const)(
    "同じ色みの%sの液を、斜めの境目をまたいでも見分けられる濃さにすること",
    (_, pale, deep) => {
      const sameSide = getContrastRatio(
        getReagentColor(deep),
        getReagentColor(pale),
      );
      const acrossSplit = getContrastRatioAcrossSplit(
        getReagentColor(deep),
        getReagentColor(pale),
      );

      expect(sameSide).toBeGreaterThanOrEqual(1.27);
      expect(acrossSplit).toBeGreaterThanOrEqual(1.1);
    },
  );
});

describe("getReagentStreamColor", () => {
  test.each(reagentIndexes)(
    "番号 %i の注ぐ流れを、白いガラスの前で見せること",
    (index) => {
      const ratio = getContrastRatio(
        getReagentStreamColor(index),
        "color-mix(in oklab, var(--play-ground-color) 22%, white)",
      );

      expect(ratio).toBeGreaterThanOrEqual(3);
    },
  );
});
