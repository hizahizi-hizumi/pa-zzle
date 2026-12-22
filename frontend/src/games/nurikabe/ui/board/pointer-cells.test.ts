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
  const upperLeftCellCenter = { x: 0.5, y: 0.5 };
  const lowerRightCellCenter = { x: 3.5, y: 2.5 };
  const cases = [
    ["隣のマスの縁から 0.15マス手前まで入った", { x: 1.14, y: 0.5 }, [], 0],
    ["隣のマスの縁から 0.15マス入った", { x: 1.15, y: 0.5 }, [1], 1],
    ["隣のマスを通り越した", { x: 3.5, y: 0.5 }, [1, 2, 3], 3],
  ] as const;

  test.each(cases)(
    "%s指が入ったマスを、入った順に返すこと",
    (_, to, enteredCells, cell) => {
      const traced = listEnteredCells(size, upperLeftCellCenter, to, 0);

      expect(traced).toEqual({ enteredCells, cell });
    },
  );

  test("盤面の外へ出た指は、縁のマスにとどまること", () => {
    const traced = listEnteredCells(
      size,
      lowerRightCellCenter,
      { x: 5, y: 4 },
      11,
    );

    expect(traced).toEqual({ enteredCells: [], cell: 11 });
  });
});
