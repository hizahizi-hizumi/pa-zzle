import {
  getMoonlightArrivalMs,
  MOONLIGHT_SWEEP_MS,
} from "@/games/lights-off/ui/board/clear/moonlight";

describe("getMoonlightArrivalMs", () => {
  test("盤の真ん中の窓を、半分の時刻に通ること", () => {
    const arrivalMs = getMoonlightArrivalMs(5, { row: 2, column: 2 });

    expect(arrivalMs).toBeCloseTo(MOONLIGHT_SWEEP_MS / 2);
  });

  test("右の窓ほど遅く、同じ列では下の窓ほど早く通ること", () => {
    const [topLeft, topRight, bottomRight] = [
      { row: 0, column: 0 },
      { row: 0, column: 6 },
      { row: 6, column: 6 },
    ].map((position) => getMoonlightArrivalMs(7, position));

    expect(topRight).toBeGreaterThan(topLeft ?? 0);
    expect(bottomRight).toBeLessThan(topRight ?? 0);
  });
});
