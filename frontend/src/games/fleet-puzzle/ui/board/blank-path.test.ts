import { getBlankPath } from "@/games/fleet-puzzle/ui/board/blank-path";

describe("getBlankPath", () => {
  test.each([
    [
      "右と下と斜め右下が空白なら、角まではみ出させる",
      [0, 1, 3, 4],
      "M0 0H1.03V1.03H0Z",
    ],
    [
      "斜め右下だけ空白でなければ、角へははみ出させない",
      [0, 1, 3],
      "M0 0H1.03V1H1V1.03H0Z",
    ],
    ["右も下も空白でなければ、はみ出させない", [0], "M0 0H1V1H1V1H0Z"],
  ])("%s こと", (_, blankCells, path) => {
    const blankPath = getBlankPath(3, new Set(blankCells), 0, 0.03);

    expect(blankPath).toBe(path);
  });
});
