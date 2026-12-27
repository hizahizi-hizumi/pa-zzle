import { getRouteLinePath } from "@/games/hitofude-puzzle/ui/board/route-line";

describe("getRouteLinePath", () => {
  test("まだ引いていない道は、始点に長さ0の線を置くこと", () => {
    const path = getRouteLinePath([{ x: 0.5, y: 0.5 }]);

    expect(path).toBe("M50 50h0");
  });

  test("まっすぐな道は、マスの中心をそのまま結ぶこと", () => {
    const path = getRouteLinePath([
      { x: 0.5, y: 0.5 },
      { x: 1.5, y: 0.5 },
      { x: 2.5, y: 0.5 },
    ]);

    expect(path).toBe("M50 50L250 50");
  });

  test("曲がるマスでは、中心の手前から先までを曲線で丸めること", () => {
    const path = getRouteLinePath([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ]);

    expect(path).toBe("M0 0L62 0A38 38 0 0 1 100 38L100 100");
  });
});
