import {
  getLightsOffCellPosition,
  isLightsOffPressableCell,
  type LightsOffBoard,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";

const board: LightsOffBoard = { size: 3, holeCellIndices: [4] };

describe("getLightsOffCellPosition", () => {
  test("左上から右へ数えた番号を、行と列に直すこと", () => {
    const position = getLightsOffCellPosition(3, 5);

    expect(position).toEqual({ row: 1, column: 2 });
  });
});

describe("isLightsOffPressableCell", () => {
  const cases = [
    ["最初のマスは、押せる", 0, true],
    ["最後のマスは、押せる", 8, true],
    ["穴は、押せない", 4, false],
    ["負の番号は、押せない", -1, false],
    ["マスの数ちょうどの番号は、押せない", 9, false],
    ["整数でない番号は、押せない", 0.5, false],
  ] as const;

  test.each(cases)("%sとみなすこと", (_, cellIndex, expected) => {
    const pressable = isLightsOffPressableCell(board, cellIndex);

    expect(pressable).toBe(expected);
  });
});

describe("listFlaggedLightsOffCells", () => {
  test("値の立っているマスの番号を、小さい順に返すこと", () => {
    const cellIndices = listFlaggedLightsOffCells([false, true, false, true]);

    expect(cellIndices).toEqual([1, 3]);
  });
});
