import {
  type CellSet,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import { createLightGroupCounter } from "@/games/lights-off/problem/generation/light-groups";
import { createLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";

describe("createLightGroupCounter", () => {
  const board = createLightsOffReadingBoard({ size: 5, holeCellIndices: [] });
  const cases: readonly (readonly [string, CellSet, CellSet, number])[] = [
    ["明かりが無ければ0", 0n, 0n, 0],
    ["1回の押しで一緒に消せる2つは1", toCellSet([0, 2]), 0n, 1],
    ["離れた2つは2", toCellSet([0, 3]), 0n, 2],
    ["四隅と真ん中は5", toCellSet([0, 4, 12, 20, 24]), 0n, 5],
    ["間のマスをもう押した2つは2", toCellSet([0, 2]), toCellSet([1]), 2],
  ];

  test.each(cases)("%sと数えること", (_, lights, pressedCells, expected) => {
    const groupCount = createLightGroupCounter(board)(
      lights,
      board.pressableCells & ~pressedCells,
    );

    expect(groupCount).toBe(expected);
  });
});
