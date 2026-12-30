import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import {
  getNextTentsPlacement,
  growTentsGrass,
  placeTentsPlacement,
} from "@/games/tents/puzzle/transitions";

const { board } = parseTentsSolvedLayout(["TA.", "...", "AT."]);

describe("getNextTentsPlacement", () => {
  const cases = [
    [null, "primary", "tent"],
    ["tent", "primary", null],
    ["grass", "primary", null],
    [null, "secondary", "grass"],
    ["tent", "secondary", null],
    ["grass", "secondary", null],
  ] as const;

  test.each(cases)(
    "%s のマスを %s で押すと %s に変えること",
    (placement, button, expected) => {
      const result = getNextTentsPlacement(placement, button);

      expect(result).toBe(expected);
    },
  );

  describe("張らない印だけを付け外しする場合", () => {
    const grassCases = [
      [null, "grass"],
      ["tent", "grass"],
      ["grass", null],
    ] as const;

    test.each(grassCases)(
      "%s のマスを、どちらのボタンで押しても %s に変えること",
      (placement, expected) => {
        const results = (["primary", "secondary"] as const).map((button) =>
          getNextTentsPlacement(placement, button, "grass"),
        );

        expect(results).toEqual([expected, expected]);
      },
    );
  });
});

describe("placeTentsPlacement", () => {
  const placements = [
    null,
    "tent",
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ] as const;

  const placementCases = [
    ["空き地へテント", 2, "tent"],
    ["空き地へ張らない印", 2, "grass"],
    ["テントのマスへ張らない印", 1, "grass"],
    ["テントのマスを空き地", 1, null],
  ] as const;

  test.each(placementCases)(
    "%s を置くこと",
    (_caseName, cellIndex, placement) => {
      const result = placeTentsPlacement(
        board,
        placements,
        cellIndex,
        placement,
      );

      expect(result[cellIndex]).toBe(placement);
    },
  );

  const unchangedCases = [
    ["木のマス", 0, "tent"],
    ["同じものを置いたマス", 1, "tent"],
    ["盤面の外のマス", 9, "tent"],
  ] as const;

  test.each(unchangedCases)(
    "%s は変えずに同じ置き方を返すこと",
    (_caseName, cellIndex, placement) => {
      const result = placeTentsPlacement(
        board,
        placements,
        cellIndex,
        placement,
      );

      expect(result).toBe(placements);
    },
  );
});

describe("growTentsGrass", () => {
  const placements = [
    null,
    "tent",
    null,
    "grass",
    null,
    null,
    null,
    null,
    null,
  ] as const;

  test("木・テント・張らない印を通り抜けて、空き地だけを張らない印にすること", () => {
    const result = growTentsGrass(board, placements, [0, 1, 2, 3, 4]);

    expect(result).toEqual([
      null,
      "tent",
      "grass",
      "grass",
      "grass",
      null,
      null,
      null,
      null,
    ]);
  });

  test("空き地を通らないなぞりでは、同じ置き方を返すこと", () => {
    const result = growTentsGrass(board, placements, [0, 1]);

    expect(result).toBe(placements);
  });
});
