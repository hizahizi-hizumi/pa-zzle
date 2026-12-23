import { createShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import { getShikakuScoreCriteria } from "@/games/shikaku/ui/result/ShikakuResultScreen/score-criteria";

describe("getShikakuScoreCriteria", () => {
  const result = createShikakuResult(
    {
      elapsedMs: 60_000,
      misplacedRectangleCount: 1,
      moveCount: 14,
      restartCount: 1,
      undoCount: 2,
    },
    {
      cellCount: 49,
      clueCount: 10,
      oneAheadCount: 0,
      deepLookaheadCount: 0,
      heldReadingCount: 0,
    },
  );

  test("速さはマスと数字の数から基準時間を求める式を言うこと", () => {
    const [speed] = getShikakuScoreCriteria(result);

    expect(speed?.description).toContain(
      "盤面把握10秒 + 盤面49マス × 1秒 + 数字10個 × 4秒",
    );
  });

  test("正確さは置き違いだけを減点し、その数え方を言うこと", () => {
    const [, accuracy] = getShikakuScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "30点から、置き違い1回につき3点を減らす。",
    );
    expect(accuracy?.description).toContain(
      "クリアした盤面に残らなかった四角の数",
    );
    expect(accuracy?.description).toContain(
      "「待った」・「盤面を戻す」の回数は減点しない",
    );
  });
});
