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
  test("1段の幅は、すべての船を並べた幅にすること", () => {
    const { single } = layoutFleetList(createFleet({ 1: 3, 2: 2, 3: 1 }));

    expect(single.height).toBeCloseTo(1.42);
    expect(single.width).toBeCloseTo(13.2);
  });

  test("2段の幅は、長いほうの段がいちばん短くなる分け方の幅にすること", () => {
    const { double } = layoutFleetList(
      createFleet({ 1: 3, 2: 3, 3: 2, 4: 1, 5: 1 }),
    );

    expect(double.height).toBeCloseTo(2.96);
    expect(double.width).toBeCloseTo(17.7);
  });

  test("船の長さが1種類なら、2段でも分けずに1段と同じ幅にすること", () => {
    const { single, double } = layoutFleetList(createFleet({ 2: 2 }));

    expect(double.width).toBe(single.width);
  });
});
