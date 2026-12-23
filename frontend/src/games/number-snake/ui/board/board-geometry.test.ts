import {
  findCellAt,
  listFingerCells,
} from "@/games/number-snake/ui/board/board-geometry";

describe("findCellAt", () => {
  const cases = [
    ["マスの中", { x: 2.9, y: 1.1 }, 5],
    ["右の外", { x: 3, y: 1.1 }, null],
    ["上の外", { x: 1, y: -0.1 }, null],
    ["数にならない座標", { x: Number.NaN, y: Number.NaN }, null],
  ] as const;

  test.each(cases)(
    "%sを、マスの番号か null にすること",
    (_, point, expected) => {
      const cellIndex = findCellAt(3, point);

      expect(cellIndex).toBe(expected);
    },
  );
});

describe("listFingerCells", () => {
  const cases = [
    ["横に一気に動かした", { x: 0.5, y: 0.5 }, { x: 2.5, y: 0.5 }, [0, 1, 2]],
    ["斜めに一気に動かした", { x: 0.5, y: 0.5 }, { x: 2.5, y: 2.5 }, [0, 4, 8]],
    ["斜めの線がずれた", { x: 0.65, y: 0.35 }, { x: 2.65, y: 2.35 }, [0, 4, 8]],
    ["マスの角で止めた", { x: 0.95, y: 0.95 }, { x: 1.05, y: 1.05 }, []],
  ] as const;

  test.each(cases)(
    "%s指が入ったマスだけを順に返すこと",
    (_, from, to, expected) => {
      const cellIndices = listFingerCells(3, from, to);

      expect(cellIndices).toEqual(expected);
    },
  );
});
