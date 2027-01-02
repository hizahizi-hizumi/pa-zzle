import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  findNextLightsOffCell,
  lightsOffArrowKeys,
} from "@/games/lights-off/ui/board/keyboard-input";

const centerHole = parseLightsOffGrid(["---", "-.-", "---"]).board;
const cornerHoles = parseLightsOffGrid([".-.", "---", ".-."]).board;

describe("findNextLightsOffCell", () => {
  const cases = [
    ["隣のマスへ移る", centerHole, "ArrowRight", 0, 1],
    ["穴を飛び越えて、その先のマスへ移る", centerHole, "ArrowDown", 1, 7],
    ["盤の端では動かない", centerHole, "ArrowLeft", 3, 3],
    ["盤の上の端では動かない", centerHole, "ArrowUp", 2, 2],
    ["穴の先が盤の外なら動かない", cornerHoles, "ArrowUp", 3, 3],
  ] as const;

  test.each(cases)("%sこと", (_, board, key, from, expected) => {
    const move = lightsOffArrowKeys.find((candidate) => candidate.key === key)!;
    const cellIndex = findNextLightsOffCell(board, from, move);

    expect(cellIndex).toBe(expected);
  });
});
