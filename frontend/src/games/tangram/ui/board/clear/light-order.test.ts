import { getClearLightOrders } from "@/games/tangram/ui/board/clear/light-order";

describe("getClearLightOrders", () => {
  test("最後に置いたピースから、近い順に番号を付けること", () => {
    const orders = getClearLightOrders(
      [
        { x: 0, y: 0 },
        { x: 30, y: 0 },
        { x: 10, y: 0 },
      ],
      1,
    );

    expect(orders).toEqual([2, 0, 1]);
  });
});
