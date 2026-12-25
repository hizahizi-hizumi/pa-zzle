import { createReadingBoard } from "@/games/skyscrapers/problem/generation/reading-board";
import { listVisibleRangeReadings } from "@/games/skyscrapers/problem/generation/visible-range-readings";

function toMask(heights: readonly number[]): number {
  return heights.reduce((mask, height) => mask | (1 << (height - 1)), 0);
}

/** いちばん上の行の左に外の数字を置く。ほかの行には、どの高さも入る。 */
function findReadings(leftClue: number, row: readonly (readonly number[])[]) {
  const size = row.length;
  const clues = Array.from({ length: size * 4 }, () => 0);
  clues[0] = leftClue;
  const candidates = Array.from({ length: size * size }, (_, cell) =>
    cell < size ? toMask(row[cell]!) : (1 << size) - 1,
  );
  return listVisibleRangeReadings(createReadingBoard(clues), candidates);
}

describe("listVisibleRangeReadings", () => {
  const all = [1, 2, 3, 4, 5];
  const cases = [
    [
      "見えるビルが最も多くても外の数字に足りない高さを消すこと",
      4,
      [[1, 2], [1, 2, 4], [3], [4, 5], [1, 2, 4, 5]],
      [1, toMask([1, 2])],
    ],
    [
      "見えるビルが最も少なくても外の数字を超える高さを消すこと",
      2,
      [[2, 4], [1, 3], [1, 3, 4], [5], [1, 2, 3, 4]],
      [2, toMask([1, 3])],
    ],
  ] as const;

  test.each(cases)("%s", (_, clue, row, effect) => {
    const readings = findReadings(clue, row);

    expect(readings).toEqual([{ kind: "range", weight: 2, effects: [effect] }]);
  });

  test("どの高さでも外の数字に届きうる行は、読みを返さないこと", () => {
    const readings = findReadings(3, [[1, 2, 3], [1, 2, 3, 4], all, all, all]);

    expect(readings).toEqual([]);
  });
});
