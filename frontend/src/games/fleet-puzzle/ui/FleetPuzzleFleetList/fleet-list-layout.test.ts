import { layoutFleetList } from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList/fleet-list-layout";

function createFleet(requiredCounts: Readonly<Record<number, number>>) {
  return Object.entries(requiredCounts)
    .map(([length, requiredCount]) => ({
      length: Number(length),
      requiredCount,
    }))
    .reverse();
}

describe("layoutFleetList", () => {
  test("船の少ない一覧は、1段に並べること", () => {
    const { width, height } = layoutFleetList(
      createFleet({ 1: 3, 2: 2, 3: 1 }),
    );

    expect(height).toBeCloseTo(1.42);
    expect(width).toBeCloseTo(13.2);
  });

  test("船の多い一覧は、長い2種類とほかに分けた2段の、長いほうの幅で並べること", () => {
    const { width, height } = layoutFleetList(
      createFleet({ 1: 3, 2: 3, 3: 2, 4: 1, 5: 1 }),
    );

    expect(height).toBeCloseTo(2.96);
    expect(width).toBeCloseTo(17.7);
  });
});
