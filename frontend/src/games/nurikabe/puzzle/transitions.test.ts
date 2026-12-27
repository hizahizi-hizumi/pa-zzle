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
  const { clueGrid, board } = parseNurikabePosition(["2.#+"]);

  const cases = [
    ["空白", 1, "forward", { paint: "sea", pendingPress: null }, "2##+"],
    ["空白", 1, "backward", { paint: "island", pendingPress: null }, "2+#+"],
    ["壁", 2, "forward", { paint: "sea", pendingPress: "island" }, "2.#+"],
    ["壁", 2, "backward", { paint: "sea", pendingPress: "blank" }, "2.#+"],
    ["印", 3, "forward", { paint: "island", pendingPress: "blank" }, "2.#+"],
  ] as const;

  test.each(cases)(
    "%s（マス %i）を %s に押し始めると、空白だけをすぐに塗り、壁と印は離すまで変えないこと",
    (_, cellIndex, direction, stroke, rows) => {
      const result = startNurikabeStroke(clueGrid, board, cellIndex, direction);

      expect(result).toEqual({
        board: parseNurikabePosition([rows]).board,
        stroke: { cellIndex, ...stroke },
      });
    },
  );

  test("数字のマスからは、なぞりを始めないこと", () => {
    const result = startNurikabeStroke(clueGrid, board, 0, "forward");

    expect(result).toBeNull();
  });
});

describe("extendNurikabeStroke", () => {
  const { clueGrid, board } = parseNurikabePosition(["#.+#3"]);
  const seaStroke = {
    cellIndex: 0,
    paint: "sea",
    pendingPress: "island",
  } as const;

  test.each([
    ["空白", 1, "##+#3"],
    ["印", 2, "#.+#3"],
    ["壁", 3, "#.+#3"],
    ["数字", 4, "#.+#3"],
  ] as const)(
    "%sのマスへ入ると、空白だけを始めのマスと同じ状態に塗り、押したマスの塗り替えをやめること",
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
    ["ほかのマスへ入らずに離すと、押したマスを変えること", "island", "+.3"],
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
