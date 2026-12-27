import { findPaintHeading } from "@/games/nurikabe/ui/board/NurikabeBoard/paint-heading";

describe("findPaintHeading", () => {
  const cases = [
    ["右隣", 4, 5, "right"],
    ["左隣", 4, 3, "left"],
    ["下隣", 4, 7, "down"],
    ["上隣", 4, 1, "up"],
    ["同じ行の離れた左のマス", 5, 3, "left"],
    ["同じ列の離れた上のマス", 7, 1, "up"],
    ["前の行の右端", 3, 2, "right"],
  ] as const;

  test.each(cases)("%sへ進むときの向きを返すこと", (_, from, to, expected) => {
    const heading = findPaintHeading(3, from, to);

    expect(heading).toBe(expected);
  });
});
