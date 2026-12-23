import { isSkyscrapersSolved } from "@/games/skyscrapers/puzzle/rules";
import {
  _private,
  createRowExample,
  uniqueExamples,
  viewExamples,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";

const { goalBoard, goalSolution } = _private;

describe("ゴールの盤面", () => {
  test("ビルを全部建てると、決まりを全部満たすこと", () => {
    const solved = isSkyscrapersSolved(goalBoard, goalSolution);

    expect(solved).toBe(true);
  });
});

describe("createRowExample", () => {
  const seenCases = [
    ["数字と合う例", viewExamples.allowed, viewExamples.allowed.clue],
    ["数字と合わない例", viewExamples.disallowed, 3],
  ] as const;

  test.each(seenCases)(
    "%s で、左から見えるビルの数を示すこと",
    (_, example, expected) => {
      const { lots } = createRowExample(example);

      expect(
        lots.filter(({ visibleFromViewpoint }) => visibleFromViewpoint),
      ).toHaveLength(expected);
    },
  );

  const duplicatedCases = [
    ["全部違う高さの例", uniqueExamples.allowed, 0],
    ["同じ高さが並ぶ例", uniqueExamples.disallowed, 2],
  ] as const;

  test.each(duplicatedCases)(
    "%s で、同じ高さのビルの数を示すこと",
    (_, example, expected) => {
      const { lots } = createRowExample(example);

      expect(lots.filter(({ duplicated }) => duplicated)).toHaveLength(
        expected,
      );
    },
  );
});
