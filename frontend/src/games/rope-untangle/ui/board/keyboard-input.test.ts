import { findNextHole } from "@/games/rope-untangle/ui/board/keyboard-input";

describe("findNextHole", () => {
  // 穴10の輪では、0〜4 が右側の上から下、5〜9 が左側の下から上に並ぶ。
  const cases = [
    ["右側で下を押すと、時計回りに1つ進む", "down", 1, 2],
    ["左側で下を押すと、反時計回りに1つ進む", "down", 7, 6],
    ["上で右を押すと、右隣の穴へ移る", "right", 9, 0],
    ["下で右を押すと、右隣の穴へ移る", "right", 5, 4],
    ["右の端で右を押しても、動かない", "right", 2, 2],
  ] as const;

  test.each(cases)("%sこと", (_, direction, from, expected) => {
    const hole = findNextHole(10, from, direction);

    expect(hole).toBe(expected);
  });
});
