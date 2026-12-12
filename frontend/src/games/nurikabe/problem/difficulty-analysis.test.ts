import { analyzeNurikabeDifficulty } from "@/games/nurikabe/problem/difficulty-analysis";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

describe("analyzeNurikabeDifficulty", () => {
  test("読むモデルで解き切れる問題の特徴と規模を返すこと", () => {
    const analysis = analyzeNurikabeDifficulty(
      parseNurikabeClueRows([
        ".......",
        "...5.2.",
        ".......",
        ".1.....",
        "....1..",
        "1..2.3.",
        ".......",
      ]),
    );

    expect(analysis).toMatchObject({
      status: "analyzed",
      scale: { width: 7, height: 7, clueCount: 7, maximumClue: 5 },
      features: { maximumTier: 2 },
    });
  });

  test.each([
    ["答えが2つ以上の問題", ["...", ".2.", "..."], "multiple-solutions"],
    ["答えが無い問題", ["2.", ".2"], "no-solution"],
    ["始めから決まりに反する問題", ["11.", "...", "..."], "no-solution"],
  ])("%sを不成立にすること", (_, rows, reason) => {
    const analysis = analyzeNurikabeDifficulty(parseNurikabeClueRows(rows));

    expect(analysis).toMatchObject({ status: "invalid", reason });
  });
});
