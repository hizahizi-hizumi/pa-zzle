import {
  getBuildingGeometry,
  getMemoPlace,
  LOT_UNITS,
} from "@/games/skyscrapers/ui/board/building-geometry";

const sizes = [4, 5, 6, 7];

function listHeights(size: number): number[] {
  return Array.from({ length: size }, (_, index) => index + 1);
}

describe("getBuildingGeometry", () => {
  test.each(sizes)(
    "一辺 %s の街で、どの高さのビルもマスの中に収めること",
    (size) => {
      const coordinates = listHeights(size).flatMap((height) =>
        getBuildingGeometry(size, height).silhouette.flat(),
      );

      expect(Math.min(...coordinates)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...coordinates)).toBeLessThanOrEqual(LOT_UNITS);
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
    "一辺 %s の街で、高さごとに違う所をマスの中に取ること",
    (size) => {
      const places = listHeights(size).map((height) =>
        getMemoPlace(size, height),
      );

      expect(new Set(places.map(({ x, y }) => `${x},${y}`)).size).toBe(size);
      expect(
        places.every(({ y, fontSize }) => y + fontSize / 2 <= LOT_UNITS),
      ).toBe(true);
    },
  );
});
