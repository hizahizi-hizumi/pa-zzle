import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  findNextLightsOffCell,
  lightsOffArrowKeys,
} from "@/games/lights-off/ui/board/keyboard-input";

const { board } = parseLightsOffGrid(["---", "-.-", "---"]);

describe("findNextLightsOffCell", () => {
  const cases = [
    ["隣のマスへ移る", "ArrowRight", 0, 1],
    ["穴を飛び越えて、その先のマスへ移る", "ArrowDown", 1, 7],
    ["盤の端では動かない", "ArrowLeft", 3, 3],
    ["盤の上の端では動かない", "ArrowUp", 2, 2],
  ] as const;

  test.each(cases)("%sこと", (_, key, from, expected) => {
    const move = lightsOffArrowKeys.find((candidate) => candidate.key === key)!;
    const cellIndex = findNextLightsOffCell(board, from, move);

    expect(cellIndex).toBe(expected);
  });
});
