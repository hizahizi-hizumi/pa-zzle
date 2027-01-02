import { createNumberPyramidResult } from "@/games/number-pyramid/play/use-number-pyramid-play";
import { getNumberPyramidScoreCriteria } from "@/games/number-pyramid/ui/result/NumberPyramidResultScreen/score-criteria";

describe("getNumberPyramidScoreCriteria", () => {
  const result = createNumberPyramidResult(
    { elapsedMs: 60_000, correctionCount: 1, undoCount: 0, restartCount: 0 },
    { emptyCellCount: 7 },
  );

  test("速さは、空いたマスの数から基準時間を求める式を言うこと", () => {
    const [speed] = getNumberPyramidScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 空き7マス × 15秒",
    );
  });

  test("正確さは、入れ直しだけを減点すること", () => {
    const [, accuracy] = getNumberPyramidScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "30点から、入れ直し1回につき3点を減らす。",
    );
  });
});
