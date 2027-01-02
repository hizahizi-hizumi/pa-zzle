import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import {
  endNurikabeStroke,
  extendNurikabeStroke,
  getNextNurikabeCell,
  paintNurikabeCell,
  startNurikabeStroke,
} from "@/games/nurikabe/puzzle/transitions";

describe("getNextNurikabeCell", () => {
  const cases = [
    ["壁を塗る切り替えで空白を押す", "blank", "primary", "sea", "sea"],
    ["壁を塗る切り替えで壁を押す", "sea", "primary", "sea", "blank"],
    ["壁を塗る切り替えで庭の印を押す", "island", "primary", "sea", "blank"],
    [
      "壁を塗る切り替えで空白を右クリックする",
      "blank",
      "secondary",
      "sea",
      "island",
    ],
    [
      "壁を塗る切り替えで壁を右クリックする",
      "sea",
      "secondary",
      "sea",
      "blank",
    ],
    [
      "壁を塗る切り替えで庭の印を右クリックする",
      "island",
      "secondary",
      "sea",
      "blank",
    ],
    [
      "庭の印を付ける切り替えで空白を押す",
      "blank",
      "primary",
      "island",
      "island",
    ],
    ["庭の印を付ける切り替えで壁を押す", "sea", "primary", "island", "island"],
    [
      "庭の印を付ける切り替えで庭の印を押す",
      "island",
      "primary",
      "island",
      "blank",
    ],
    [
      "庭の印を付ける切り替えで壁を右クリックする",
      "sea",
      "secondary",
      "island",
      "island",
    ],
    [
      "庭の印を付ける切り替えで庭の印を右クリックする",
      "island",
      "secondary",
      "island",
      "blank",
    ],
  ] as const;

  test.each(cases)(
    "%sと、%s から変えた姿を返すこと",
    (_, cell, button, inputMode, expected) => {
      const result = getNextNurikabeCell(cell, button, inputMode);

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
  const { clueGrid, board } = parseNurikabePosition(["2.#+"]);

  const cases = [
    ["空白を押す", 1, "primary", "sea", "sea", null, "2##+"],
    ["空白を右クリックする", 1, "secondary", "sea", "island", null, "2+#+"],
    [
      "印の切り替えで空白を押す",
      1,
      "primary",
      "island",
      "island",
      null,
      "2+#+",
    ],
    ["壁を押す", 2, "primary", "sea", "sea", "blank", "2.#+"],
    ["壁を右クリックする", 2, "secondary", "sea", "island", "blank", "2.#+"],
    [
      "印の切り替えで壁を押す",
      2,
      "primary",
      "island",
      "island",
      "island",
      "2.#+",
    ],
    ["印を押す", 3, "primary", "sea", "sea", "blank", "2.#+"],
    [
      "印の切り替えで印を押す",
      3,
      "primary",
      "island",
      "island",
      "blank",
      "2.#+",
    ],
  ] as const;

  test.each(cases)(
    "%sと、空白だけをすぐに塗り、壁と印は離すまで変えず、始めのマスによらずに押し方で塗る物を決めること",
    (_, cellIndex, button, inputMode, paint, pendingPress, rows) => {
      const result = startNurikabeStroke(
        clueGrid,
        board,
        cellIndex,
        button,
        inputMode,
      );

      expect(result).toEqual({
        board: parseNurikabePosition([rows]).board,
        stroke: { cellIndex, paint, pendingPress },
      });
    },
  );

  test("数字のマスからは、なぞりを始めないこと", () => {
    const result = startNurikabeStroke(clueGrid, board, 0, "primary", "sea");

    expect(result).toBeNull();
  });
});

describe("extendNurikabeStroke", () => {
  const { clueGrid, board } = parseNurikabePosition(["#.+#3"]);
  const seaStroke = {
    cellIndex: 0,
    paint: "sea",
    pendingPress: "blank",
  } as const;

  test.each([
    ["空白", 1, "##+#3"],
    ["印", 2, "#.+#3"],
    ["壁", 3, "#.+#3"],
    ["数字", 4, "#.+#3"],
  ] as const)(
    "%sのマスへ入ると、空白だけを塗り、押したマスの塗り替えをやめること",
    (_, cellIndex, rows) => {
      const result = extendNurikabeStroke(
        clueGrid,
        board,
        seaStroke,
        cellIndex,
      );

      expect(result).toEqual({
        board: parseNurikabePosition([rows]).board,
        stroke: { ...seaStroke, pendingPress: null },
      });
    },
  );
});

describe("endNurikabeStroke", () => {
  const { clueGrid, board } = parseNurikabePosition(["#.3"]);

  test.each([
    ["ほかのマスへ入らずに離すと、押したマスを変えること", "blank", "..3"],
    ["ほかのマスへ入ってから離すと、押したマスを変えないこと", null, "#.3"],
  ] as const)("%s", (_, pendingPress, rows) => {
    const result = endNurikabeStroke(clueGrid, board, {
      cellIndex: 0,
      paint: "sea",
      pendingPress,
    });

    expect(result).toEqual(parseNurikabePosition([rows]).board);
  });
});
