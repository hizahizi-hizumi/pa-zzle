import { getMistPath } from "@/games/fleet-puzzle/ui/board/mist-path";

describe("getMistPath", () => {
  test.each([
    [
      "右と下と斜め右下が霧なら、角まではみ出させる",
      [0, 1, 3, 4],
      "M0 0H1.03V1.03H0Z",
    ],
    [
      "斜め右下だけ晴れていれば、角へははみ出させない",
      [0, 1, 3],
      "M0 0H1.03V1H1V1.03H0Z",
    ],
    ["右も下も晴れていれば、はみ出させない", [0], "M0 0H1V1H1V1H0Z"],
  ])("%s こと", (_, mistCells, path) => {
    const mistPath = getMistPath(3, new Set(mistCells), 0, 0.03);

    expect(mistPath).toBe(path);
  });
});
