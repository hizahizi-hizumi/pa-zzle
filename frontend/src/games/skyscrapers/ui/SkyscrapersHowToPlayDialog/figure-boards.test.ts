import { isSkyscrapersSolved } from "@/games/skyscrapers/puzzle/rules";
import {
  _private,
  retractionFlows,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";

const { goalBoard, goalSolution } = _private;

describe("ゴールの盤面", () => {
  test("決まりを全部満たすこと", () => {
    const solved = isSkyscrapersSolved(goalBoard, goalSolution);

    expect(solved).toBe(true);
  });
});

describe("retractionFlows", () => {
  const cases = [
    [
      "ほかのマスを選ぶ前の建て替え",
      "sameLot",
      [
        [2, 1, null],
        [2, 1, 3],
        [2, 1, 4],
      ],
      [0, 0, 0],
    ],
    [
      "建て替えたビルを待ったで元の高さに戻す流れ",
      "restored",
      [
        [2, 1, null],
        [3, 1, null],
        [2, 1, null],
      ],
      [0, 1, 1],
    ],
    [
      "間に何も建てずに2棟を消す流れ",
      "continued",
      [
        [2, 1, null],
        [null, null, null],
      ],
      [0, 1],
    ],
  ] as const;

  test.each(cases)(
    "%s では、同じ街から始めた各コマの高さと、本番の建て直しの数を示すこと",
    (_, name, expectedFrames, expectedCounts) => {
      const { frames, steps, retractionCount } = retractionFlows[name];

      const shown = frames.map(({ puzzleState }) =>
        [0, 4, 8].map((cellIndex) => puzzleState.heights[cellIndex]),
      );
      const counts = frames.map((frame) => frame.retractionCount);

      expect(shown).toEqual(expectedFrames);
      expect(steps).toHaveLength(frames.length - 1);
      expect(counts).toEqual(expectedCounts);
      expect(retractionCount).toBe(expectedCounts.at(-1));
    },
  );
});
