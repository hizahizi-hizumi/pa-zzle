import {
  getBrushStrokePath,
  getNibPath,
} from "@/games/hitofude-puzzle/ui/board/brush-stroke";

describe("getNibPath", () => {
  const center = { x: 1, y: 1 };

  test("中心の周りに、大きさを掛けた斜めの筆先を描くこと", () => {
    const path = getNibPath(center, 2);

    expect(path).toBe("M0.5 0.46L1.14 0.46L1.5 1.54L0.86 1.54Z");
  });
});

describe("getBrushStrokePath", () => {
  const topLeft = { x: 1, y: 1 };
  const topRight = { x: 2, y: 1 };
  const bottomLeft = { x: 1, y: 2 };
  const horizontalStroke = "M0.75 0.73L2.07 0.73L2.25 1.27L0.93 1.27Z";
  const verticalStroke =
    "M0.75 0.73L1.07 0.73L1.25 1.27L1.25 2.27L0.93 2.27L0.75 1.73Z";

  test.each([
    ["左から右へ", topLeft, topRight],
    ["右から左へ", topRight, topLeft],
  ])(
    "%s引いた跡は、両端が筆先の向きに切れた四角形になること",
    (_, from, to) => {
      const path = getBrushStrokePath(from, to);

      expect(path).toBe(horizontalStroke);
    },
  );

  test.each([
    ["上から下へ", topLeft, bottomLeft],
    ["下から上へ", bottomLeft, topLeft],
  ])("%s引いた跡は、筆先の角が残る六角形になること", (_, from, to) => {
    const path = getBrushStrokePath(from, to);

    expect(path).toBe(verticalStroke);
  });
});
