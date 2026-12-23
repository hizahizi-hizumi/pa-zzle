import { createShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import { getShikakuScoreCriteria } from "@/games/shikaku/ui/result/ShikakuResultScreen/score-criteria";

function describeCriteria(oneAheadCount: number, deepLookaheadCount: number) {
  const [accuracy, speed] = getShikakuScoreCriteria(
    createShikakuResult(
      {
        elapsedMs: 60_000,
        misplacedRectangleCount: 1,
        moveCount: 14,
        restartCount: 1,
        undoCount: 2,
      },
      {
        clueCount: 10,
        basicReadingCount: 6,
        oneAheadCount,
        deepLookaheadCount,
      },
    ),
  );
  return { accuracy: accuracy?.description, speed: speed?.description };
}

describe("getShikakuScoreCriteria", () => {
  test("正確さは、この問題で置き違いの回数が何点になるかと、その数え方を言うこと", () => {
    const { accuracy } = describeCriteria(0, 0);

    expect(accuracy).toContain(
      "四角10個のこの問題では、1回で55点、3回で46点、10回で30点",
    );
    expect(accuracy).toContain("完成した盤面に残らなかった四角の数");
    expect(accuracy).toContain(
      "「待った」・「盤面を戻す」で消した四角も数えるが、使った回数では下がらない",
    );
  });

  test("速さは、四角の数と読みの量から基準時間を求める式を言うこと", () => {
    const { speed } = describeCriteria(4, 2);

    expect(speed).toContain(
      "盤面把握10秒 + 四角10個 × 4秒 + 決められる所を探し直す6回 × 5秒 + 1手先を読む所4回 × 15秒 + 2手先以上を読む所2回 × 30秒",
    );
  });

  test("先読みの無い問題では、先読みの時間を式に出さないこと", () => {
    const { speed } = describeCriteria(0, 0);

    expect(speed).not.toContain("手先");
  });
});
