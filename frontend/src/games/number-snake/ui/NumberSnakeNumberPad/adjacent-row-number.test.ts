import { findNumberInAdjacentRow } from "@/games/number-snake/ui/NumberSnakeNumberPad/adjacent-row-number";

/** 3列2段に並び、1段目の真ん中（3）は置いてある。 */
const places = [
  { number: 2, left: 0, top: 0 },
  { number: 5, left: 96, top: 0 },
  { number: 6, left: 0, top: 48 },
  { number: 7, left: 48, top: 48 },
  { number: 8, left: 96, top: 48 },
];

describe("findNumberInAdjacentRow", () => {
  const cases = [
    ["下の段の同じ列", 5, 1, 8],
    ["上の段の同じ列", 6, -1, 2],
    ["同じ列が空いていれば、横の位置がいちばん近い", 7, -1, 2],
    ["その向きに段が無ければ無し", 8, 1, null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, from, direction, expected) => {
    const number = findNumberInAdjacentRow(places, from, direction);

    expect(number).toBe(expected);
  });
});
