import { layOutCrowd } from "@/games/shuttle-parking/ui/board/crowd-layout";

describe("layOutCrowd", () => {
  test.each([1, 15, 27, 74, 86])(
    "%i人を、全員が駐車場に収まるように並べること",
    (count) => {
      const { side, places } = layOutCrowd(count);

      expect(places).toHaveLength(count);
      for (const { x, feetY } of places) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(side);
        expect(feetY).toBeGreaterThan(1);
        expect(feetY).toBeLessThan(side);
      }
    },
  );

  test("どの行の人数も、ほかの行と1人までの違いにすること", () => {
    const { places } = layOutCrowd(86);
    const rowCounts = Object.values(
      Object.groupBy(places, ({ feetY }) => feetY.toFixed(3)),
    ).map((row) => row?.length ?? 0);

    expect(Math.max(...rowCounts) - Math.min(...rowCounts)).toBeLessThanOrEqual(
      1,
    );
  });
});
