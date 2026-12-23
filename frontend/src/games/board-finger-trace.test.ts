import {
  findBoardCellAt,
  listBoardFingerSteps,
} from "@/games/board-finger-trace";

// 0  1  2
// 3  4  5
// 6  7  8
// 9 10 11
const size = { width: 3, height: 4 };

describe("findBoardCellAt", () => {
  const cases = [
    ["いちばん下の行のマス", { x: 2.9, y: 3.1 }, 11],
    ["右の外", { x: 3, y: 1 }, null],
    ["下の外", { x: 1, y: 4 }, null],
  ] as const;

  test.each(cases)("縦長の盤面で、%sを返すこと", (_, point, expected) => {
    const cell = findBoardCellAt(size, point);

    expect(cell).toBe(expected);
  });
});

describe("listBoardFingerSteps", () => {
  const from = { x: 1.5, y: 1.5 };

  test("縦長の盤面で、下へ通り越したマスを順に移ること", () => {
    const { steps, cell } = listBoardFingerSteps(
      size,
      from,
      { x: 1.5, y: 3.5 },
      4,
    );

    expect(steps.map((step) => step.to)).toEqual([7, 10]);
    expect(cell).toBe(10);
  });

  const beforeBorder = { x: 1.9, y: 1.5 };
  const pullingCases = [
    ["引き込むマスが無ければ、境目の手前では移らない", null, []],
    ["引き込むマスへは、境目の手前で移る", 5, [5]],
    ["引き込むマスでない隣へは、境目の手前では移らない", 1, []],
  ] as const;

  test.each(pullingCases)("%sこと", (_, pullingCell, expected) => {
    const { steps } = listBoardFingerSteps(
      size,
      from,
      beforeBorder,
      4,
      pullingCell,
    );

    expect(steps.map((step) => step.to)).toEqual(expected);
  });

  test("左端のマスの左の手前へ寄っても、前の行の右端へ引き込まないこと", () => {
    const { steps } = listBoardFingerSteps(
      size,
      { x: 0.5, y: 1.5 },
      { x: 0.05, y: 1.5 },
      3,
      2,
    );

    expect(steps).toEqual([]);
  });
});
