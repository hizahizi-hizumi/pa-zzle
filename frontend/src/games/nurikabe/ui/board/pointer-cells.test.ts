import {
  findCellAt,
  listEnteredCells,
} from "@/games/nurikabe/ui/board/pointer-cells";

const size = { width: 4, height: 3 };

describe("findCellAt", () => {
  const cases = [
    ["左上のマスの中", { x: 0.5, y: 0.5 }, 0],
    ["2行目の右端のマスの中", { x: 3.9, y: 1.2 }, 7],
    ["盤面の右の外", { x: 4.1, y: 1.2 }, null],
    ["盤面の上の外", { x: 1, y: -0.1 }, null],
  ] as const;

  test.each(cases)("%s の点のマスを返すこと", (_, point, expected) => {
    const cell = findCellAt(size, point);

    expect(cell).toBe(expected);
  });
});

describe("listEnteredCells", () => {
  test("隣のマスの縁から 0.15マス入るまでは、今のマスに残ること", () => {
    const traced = listEnteredCells(
      size,
      { x: 0.5, y: 0.5 },
      { x: 1.1, y: 0.5 },
      0,
    );

    expect(traced).toEqual({ enteredCells: [], cell: 0 });
  });

  test("速く動いた指が通り越したマスも、入った順に返すこと", () => {
    const traced = listEnteredCells(
      size,
      { x: 0.5, y: 0.5 },
      { x: 3.5, y: 0.5 },
      0,
    );

    expect(traced).toEqual({ enteredCells: [1, 2, 3], cell: 3 });
  });

  test("盤面の外へ出た指は、縁のマスにとどまること", () => {
    const traced = listEnteredCells(
      size,
      { x: 3.5, y: 2.5 },
      { x: 5, y: 4 },
      11,
    );

    expect(traced).toEqual({ enteredCells: [], cell: 11 });
  });
});
