import {
  getBuildingGeometry,
  getMemoPlace,
  LOT_UNITS,
} from "@/games/skyscrapers/ui/board/building-geometry";

const sizes = [4, 5, 6, 7];

/** 選択の枠の内側。枠の太さは px で決まり、マスのいちばん小さい画面で、マスの端からここまでに収まる。 */
const FRAME_INNER_START = 9;
const FRAME_INNER_END = LOT_UNITS - FRAME_INNER_START;

/** 数字の高さは、文字の大きさの約0.72倍。 */
const DIGIT_HEIGHT_RATIO = 0.72;

function listHeights(size: number): number[] {
  return Array.from({ length: size }, (_, index) => index + 1);
}

describe("getBuildingGeometry", () => {
  test.each(sizes)(
    "一辺 %s の街で、どの高さのビルと影も、選択の枠の内側に収めること",
    (size) => {
      const coordinates = listHeights(size).flatMap((height) => {
        const { silhouette, shadow } = getBuildingGeometry(size, height);
        return [...silhouette, ...shadow].flat();
      });

      expect(Math.min(...coordinates)).toBeGreaterThanOrEqual(
        FRAME_INNER_START,
      );
      expect(Math.max(...coordinates)).toBeLessThanOrEqual(FRAME_INNER_END);
    },
  );

  test.each(sizes)(
    "一辺 %s の街で、屋上の数字を屋根の奥と手前の辺から同じだけ離すこと",
    (size) => {
      const gaps = listHeights(size).map((height) => {
        const { roof, wall, label } = getBuildingGeometry(size, height);
        const digitTop = label.baseline - label.fontSize * DIGIT_HEIGHT_RATIO;
        return { back: digitTop - roof[1]![1], front: wall.y - label.baseline };
      });

      for (const { back, front } of gaps) {
        expect(back).toBeGreaterThan(2);
        expect(back).toBeCloseTo(front);
      }
    },
  );

  test("階を高さの数だけ、壁いっぱいに下から積むこと", () => {
    const { wall, floors } = getBuildingGeometry(7, 3);

    expect(floors).toHaveLength(3);
    expect(floors[0]?.y).toBeGreaterThan(floors[2]?.y ?? 0);
    expect(floors[2]?.y).toBeCloseTo(wall.y);
  });
});

describe("getMemoPlace", () => {
  test.each(sizes)(
    "一辺 %s の街で、高さごとに違う所を選択の枠の内側に取ること",
    (size) => {
      const places = listHeights(size).map((height) =>
        getMemoPlace(size, height),
      );
      const digitTops = places.map(
        ({ baseline, fontSize }) => baseline - fontSize * DIGIT_HEIGHT_RATIO,
      );

      expect(
        new Set(places.map(({ x, baseline }) => `${x},${baseline}`)).size,
      ).toBe(size);
      expect(Math.min(...digitTops)).toBeGreaterThan(FRAME_INNER_START);
      expect(Math.max(...places.map(({ baseline }) => baseline))).toBeLessThan(
        FRAME_INNER_END,
      );
    },
  );
});
