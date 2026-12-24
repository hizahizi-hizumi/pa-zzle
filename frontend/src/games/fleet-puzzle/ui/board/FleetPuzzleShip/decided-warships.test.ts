import type { FleetPuzzleReadShape } from "@/games/fleet-puzzle/puzzle/ships";
import { listDecidedWarships } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/decided-warships";

const size = 4;

function createView(
  shapes: Readonly<Record<number, FleetPuzzleReadShape>>,
  found: boolean,
) {
  return {
    size,
    cells: Array.from({ length: size * size }, function createCell(_, index) {
      const shape = shapes[index];
      return {
        given: null,
        mark: shape ? ("ship" as const) : null,
        ship: shape
          ? { shape, connectedSides: [], found, violation: null }
          : null,
      };
    }),
  };
}

describe("listDecidedWarships", () => {
  const cases = [
    [
      "横の船",
      { 4: "left", 5: "middle", 6: "right" },
      { bowCellIndex: 4, length: 3, vertical: false },
    ],
    [
      "縦の船",
      { 2: "top", 6: "middle", 10: "middle", 14: "bottom" },
      { bowCellIndex: 2, length: 4, vertical: true },
    ],
  ] as const satisfies readonly [
    string,
    Readonly<Record<number, FleetPuzzleReadShape>>,
    unknown,
  ][];

  test.each(cases)(
    "見つけた%sを、舳先のマスと長さと向きで返すこと",
    (_, shapes, expected) => {
      const warships = listDecidedWarships(
        createView(shapes, true),
        Object.keys(shapes).map(Number),
      );

      expect(warships).toEqual([expected]);
    },
  );

  test("端の形がそろっていても、見つけた船でなければ返さないこと", () => {
    const warships = listDecidedWarships(
      createView({ 0: "left", 1: "right" }, false),
      [0, 1],
    );

    expect(warships).toEqual([]);
  });
});
