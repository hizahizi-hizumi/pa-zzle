import {
  createEmptyLightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { toggleLightsOffPress } from "@/games/lights-off/puzzle/transitions";

const { board } = parseLightsOffGrid(["----", "-.--", "----", "----"]);
const holeCellIndex = 5;
const noPresses = createEmptyLightsOffCellFlags(board);

describe("toggleLightsOffPress", () => {
  test("押したマスに印を付け、もう一度押すと外すこと", () => {
    const once = toggleLightsOffPress(board, noPresses, 10);
    const twice = toggleLightsOffPress(board, once, 10);

    expect(listFlaggedLightsOffCells(once)).toEqual([10]);
    expect(twice).toEqual(noPresses);
  });

  test("穴を押しても、渡した値をそのまま返すこと", () => {
    const presses = toggleLightsOffPress(board, noPresses, holeCellIndex);

    expect(presses).toBe(noPresses);
  });
});
