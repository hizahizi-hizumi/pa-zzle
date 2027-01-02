import { createNumberPyramidResult } from "@/games/number-pyramid/play/use-number-pyramid-play";
import { getNumberPyramidScoreCriteria } from "@/games/number-pyramid/ui/result/NumberPyramidResultScreen/score-criteria";

describe("getNumberPyramidScoreCriteria", () => {
  const result = createNumberPyramidResult(
    { elapsedMs: 60_000, correctionCount: 1, undoCount: 0, restartCount: 0 },
    {
      readingCount: 1,
      triedCount: 10,
      sumCount: 3,
      enteredCellCount: 4,
      keyPressCount: 30,
    },
  );

  test("速さは、問題の作業の量から基準時間を求める式を言うこと", () => {
    const [speed] = getNumberPyramidScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 押す操作30回 × 1秒 + 足し算と引き算3回 × 5秒 + 入る組を考える所1か所 × 25秒 + 組を探すときに確かめる数10個 × 2秒。",
    );
  });

  test("正確さは、入れ直しだけを減点すること", () => {
    const [, accuracy] = getNumberPyramidScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "30点から、入れ直し1回につき5点を減らす。",
    );
  });
});
