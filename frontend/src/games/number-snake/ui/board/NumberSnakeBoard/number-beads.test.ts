import { parseNumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { listNumberSnakeLinks } from "@/games/number-snake/puzzle/rules";
import {
  getOutwardAngle,
  listNumberBeads,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";

describe("listNumberBeads", () => {
  const numbers = parseNumberSnakeNumbers(["1 2 .", ". . .", "8 . 9"]);
  const links = listNumberSnakeLinks(3, numbers);

  test("1をしっぽ、最後の数字を頭にし、つながった側だけ相手の反対へ向けること", () => {
    const beads = listNumberBeads(3, numbers, links);

    expect(beads.map(({ number, end }) => [number, end])).toEqual([
      [1, { kind: "tail", outwardAngle: 180 }],
      [2, null],
      [8, null],
      [9, { kind: "head", outwardAngle: 45 }],
    ]);
  });
});

describe("getOutwardAngle", () => {
  const cases = [
    ["右の数字とつながると、左", 4, 5, 180],
    ["左上の数字とつながると、右下", 4, 0, 45],
    ["つながる前は、盤の中心の反対", 2, null, -45],
    ["つながる前の中央では、上", 4, null, -90],
  ] as const;

  test.each(cases)(
    "%sを向くこと",
    (_, cellIndex, neighborCellIndex, expected) => {
      const angle = getOutwardAngle(3, cellIndex, neighborCellIndex);

      expect(angle).toBe(expected);
    },
  );
});
