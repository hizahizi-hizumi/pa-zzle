import { getRouteLinePath } from "@/games/hitofude-puzzle/ui/board/route-line";

describe("getRouteLinePath", () => {
  test("曲がるマスでも、マスの中心をまっすぐ結ぶこと", () => {
    const path = getRouteLinePath([
      { x: 0.5, y: 0.5 },
      { x: 1.5, y: 0.5 },
      { x: 1.5, y: 1.5 },
    ]);

    expect(path).toBe("M0.5 0.5L1.5 0.5L1.5 1.5");
  });
});
