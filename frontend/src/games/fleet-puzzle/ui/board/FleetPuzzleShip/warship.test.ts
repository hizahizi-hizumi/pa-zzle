import type { FleetPuzzleReadShape } from "@/games/fleet-puzzle/puzzle/ships";
import { readWarship } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/warship";

const size = 4;

function readFromShapes(
  shapes: Readonly<Record<number, FleetPuzzleReadShape>>,
) {
  const cells = Array.from({ length: size * size }, (_, index) => {
    const shape = shapes[index];
    return {
      given: null,
      mark: shape ? ("ship" as const) : null,
      ship: shape ? { shape, connectedSides: [], violation: null } : null,
    };
  });
  return readWarship({ cells }, Object.keys(shapes).map(Number));
}

describe("readWarship", () => {
  const cases = [
    [
      "両端のそろった横の船",
      { 4: "left", 5: "middle", 6: "right" },
      { bowCellIndex: 4, length: 3, vertical: false },
    ],
    [
      "両端のそろった縦の船",
      { 2: "top", 6: "middle", 10: "middle", 14: "bottom" },
      { bowCellIndex: 2, length: 4, vertical: true },
    ],
  ] as const satisfies readonly [
    string,
    Readonly<Record<number, FleetPuzzleReadShape>>,
    unknown,
  ][];

  test.each(cases)(
    "%s を、舳先のマスと長さと向きで返すこと",
    (_, shapes, expected) => {
      const warship = readFromShapes(shapes);

      expect(warship).toEqual(expected);
    },
  );

  const unreadableCases = [
    ["左端だけの船", { 0: "left" }],
    ["右の端が途中のマスの船", { 0: "left", 1: "middle" }],
    ["上の端が途中のマスの船", { 0: "middle", 4: "bottom" }],
    ["両端はそろっていて曲がった船", { 0: "left", 1: "bent", 2: "right" }],
    ["1マスの船", { 5: "single" }],
  ] as const satisfies readonly [
    string,
    Readonly<Record<number, FleetPuzzleReadShape>>,
  ][];

  test.each(unreadableCases)("%s は、軍艦として返さないこと", (_, shapes) => {
    const warship = readFromShapes(shapes);

    expect(warship).toBeNull();
  });
});
