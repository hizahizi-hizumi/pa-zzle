import {
  getBuildingGeometry,
  LOT_UNITS,
} from "@/games/skyscrapers/ui/board/building-geometry";

describe("getBuildingGeometry", () => {
  test.each([4, 5, 6, 7])(
    "一辺 %s の街で、いちばん高いビルもマスの中に収めること",
    (size) => {
      const { roof, wall } = getBuildingGeometry(size, size);

      expect(roof.y).toBeGreaterThanOrEqual(0);
      expect(wall.y + wall.height).toBeLessThanOrEqual(LOT_UNITS);
    },
  );

  test("階を高さの数だけ、壁いっぱいに下から積むこと", () => {
    const { wall, floors } = getBuildingGeometry(7, 3);

    expect(floors).toHaveLength(3);
    expect(floors[0]?.y).toBeGreaterThan(floors[2]?.y ?? 0);
    expect(floors[2]?.y).toBeCloseTo(wall.y);
  });
});
