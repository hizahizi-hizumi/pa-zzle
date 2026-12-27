import {
  type NurikabeSeaErasureFlow,
  seaErasureFlows,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/sea-erasure-flow";

function listPressedCellStates({ frames }: NurikabeSeaErasureFlow): string[] {
  return frames.map(({ board }) => board.cells[0] ?? "");
}

describe("seaErasureFlows", () => {
  const cases = [
    ["pressSoon", seaErasureFlows.pressSoon, ["blank", "sea", "island"], 0],
    ["pressLater", seaErasureFlows.pressLater, ["blank", "sea", "island"], 1],
    ["undo", seaErasureFlows.undo, ["blank", "sea", "blank"], 1],
  ] as const;

  test.each(cases)(
    "%s は、本番の操作で変わるマスの姿と、本番の数え方の消した壁を持つこと",
    (_, flow, states, seaErasureCount) => {
      const pressedCellStates = listPressedCellStates(flow);

      expect(pressedCellStates).toEqual(states);
      expect(flow.seaErasureCount).toBe(seaErasureCount);
    },
  );

  test("どの流れも、同じ盤面から始まり、違反の印が出ないこと", () => {
    const flows = Object.values(seaErasureFlows);

    const starts = flows.map(({ frames }) => frames[0]?.board.cells.join());
    const violating = flows.flatMap(({ frames }) =>
      frames.flatMap(({ cells }) => cells.filter((view) => view.violating)),
    );

    expect(new Set(starts).size).toBe(1);
    expect(violating).toEqual([]);
  });
});
