import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import {
  extendNurikabeStroke,
  getNextNurikabeCell,
  paintNurikabeCell,
  startNurikabeStroke,
} from "@/games/nurikabe/puzzle/transitions";

describe("getNextNurikabeCell", () => {
  const cases = [
    ["blank", "forward", "sea"],
    ["sea", "forward", "island"],
    ["island", "forward", "blank"],
    ["blank", "backward", "island"],
    ["island", "backward", "sea"],
    ["sea", "backward", "blank"],
  ] as const;

  test.each(cases)(
    "%s を %s に巡らせると %s になること",
    (cell, direction, expected) => {
      const result = getNextNurikabeCell(cell, direction);

      expect(result).toBe(expected);
    },
  );
});

describe("paintNurikabeCell", () => {
  const { clueGrid, board } = parseNurikabePosition(["2.#"]);

  test("数字の無いマスを塗り替えること", () => {
    const result = paintNurikabeCell(clueGrid, board, 1, "sea");

    expect(result.cells).toEqual(["island", "sea", "sea"]);
  });

  test("数字のマスは変えず、同じ盤面を返すこと", () => {
    const result = paintNurikabeCell(clueGrid, board, 0, "sea");

    expect(result).toBe(board);
  });

  test("同じ状態へは塗り替えず、同じ盤面を返すこと", () => {
    const result = paintNurikabeCell(clueGrid, board, 2, "sea");

    expect(result).toBe(board);
  });
});

describe("startNurikabeStroke", () => {
  const { clueGrid, board } = parseNurikabePosition(["2.#"]);

  test("押したマスを巡らせ、押す前と後の状態をなぞりとして返すこと", () => {
    const result = startNurikabeStroke(clueGrid, board, 2, "forward");

    expect(result).toEqual({
      board: { ...board, cells: ["island", "blank", "island"] },
      stroke: { from: "sea", to: "island" },
    });
  });

  test("数字のマスからは、なぞりを始めないこと", () => {
    const result = startNurikabeStroke(clueGrid, board, 0, "forward");

    expect(result).toBeNull();
  });
});

describe("extendNurikabeStroke", () => {
  const { clueGrid, board } = parseNurikabePosition(["#.+3"]);
  const stroke = { from: "blank", to: "sea" } as const;

  test.each([
    ["押す前と同じ状態の空白", 1, ["sea", "sea", "island", "island"]],
    ["押す前と違う状態の印", 2, ["sea", "blank", "island", "island"]],
    ["数字", 3, ["sea", "blank", "island", "island"]],
  ] as const)(
    "なぞって入った%sのマスを、そのときの状態で塗り分けること",
    (_, cellIndex, expected) => {
      const result = extendNurikabeStroke(clueGrid, board, stroke, cellIndex);

      expect(result.cells).toEqual(expected);
    },
  );
});
