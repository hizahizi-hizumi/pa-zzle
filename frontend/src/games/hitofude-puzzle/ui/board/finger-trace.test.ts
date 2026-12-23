import {
  findCellAt,
  listFingerSteps,
} from "@/games/hitofude-puzzle/ui/board/finger-trace";

const size = 4;

describe("findCellAt", () => {
  const cases = [
    ["左上のマス", { x: 0.5, y: 0.5 }, 0],
    ["2行3列のマス", { x: 2.2, y: 1.9 }, 6],
    ["盤面の左の外", { x: -0.1, y: 1 }, null],
    ["盤面の下の外", { x: 1, y: 4 }, null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, point, expected) => {
    const cell = findCellAt(size, point);

    expect(cell).toBe(expected);
  });
});

describe("listFingerSteps", () => {
  test("正方形の盤面で、通り越したマスを順に1マスずつ移ること", () => {
    const { steps, cell } = listFingerSteps(
      size,
      { x: 0.5, y: 2.5 },
      { x: 3.5, y: 2.5 },
      8,
    );

    expect(steps.map((step) => step.to)).toEqual([9, 10, 11]);
    expect(cell).toBe(11);
  });
});
