import { parseLightUpBoard } from "@/games/light-up/puzzle/board";
import {
  getNextLightUpPlacement,
  placeLightUpPlacement,
} from "@/games/light-up/puzzle/transitions";

describe("getNextLightUpPlacement", () => {
  const cases = [
    ["bulb", "primary", null, "bulb"],
    ["bulb", "primary", "bulb", null],
    ["bulb", "primary", "mark", null],
    ["bulb", "secondary", null, "mark"],
    ["bulb", "secondary", "bulb", null],
    ["bulb", "secondary", "mark", null],
    ["mark", "primary", null, "mark"],
    ["mark", "primary", "bulb", "mark"],
    ["mark", "primary", "mark", null],
    ["mark", "secondary", null, "mark"],
    ["mark", "secondary", "bulb", "mark"],
    ["mark", "secondary", "mark", null],
  ] as const;

  test.each(cases)(
    "%s のモードで %s で押すと、%s を %s にすること",
    (inputMode, button, placement, expected) => {
      const result = getNextLightUpPlacement(placement, button, inputMode);

      expect(result).toBe(expected);
    },
  );
});

describe("placeLightUpPlacement", () => {
  const board = parseLightUpBoard([".1", "#."]);
  const placements = ["bulb", null, null, null] as const;

  const placementCases = [
    ["空白のマスへカメラ", 3, "bulb"],
    ["空白のマスへ印", 3, "mark"],
    ["カメラのマスへ印", 0, "mark"],
    ["カメラのマスを空白", 0, null],
  ] as const;

  test.each(placementCases)(
    "%s を置くこと",
    (_caseName, cellIndex, placement) => {
      const result = placeLightUpPlacement(
        board,
        placements,
        cellIndex,
        placement,
      );

      expect(result[cellIndex]).toBe(placement);
    },
  );

  const unchangedCases = [
    ["数字のある黒いマス", 1, "bulb"],
    ["数字の無い黒いマス", 2, "mark"],
    ["同じものを置いたマス", 0, "bulb"],
    ["盤面の外のマス", 4, "bulb"],
  ] as const;

  test.each(unchangedCases)(
    "%s は変えずに同じ置き方を返すこと",
    (_caseName, cellIndex, placement) => {
      const result = placeLightUpPlacement(
        board,
        placements,
        cellIndex,
        placement,
      );

      expect(result).toBe(placements);
    },
  );
});
