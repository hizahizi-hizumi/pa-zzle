import { createNumberSnakeResult } from "@/games/number-snake/play/use-number-snake-play";
import { getNumberSnakeScoreCriteria } from "@/games/number-snake/ui/result/NumberSnakeResultScreen/score-criteria";

function createResult(readings: {
  cellReadingCount: number;
  immediateContradictionCount: number;
  lookaheadCount: number;
}) {
  return createNumberSnakeResult(
    {
      elapsedMs: 60_000,
      withdrawalCount: 1,
      undoCount: 2,
      restartCount: 1,
      inputCount: 12,
    },
    { hiddenNumberCount: 10, heldNumberCount: 3, ...readings },
  );
}

const withoutReadings = createResult({
  cellReadingCount: 0,
  immediateContradictionCount: 0,
  lookaheadCount: 0,
});

describe("getNumberSnakeScoreCriteria", () => {
  test("速さは、置く数字の数と読みの量から基準時間を求める式を言うこと", () => {
    const [speed] = getNumberSnakeScoreCriteria(
      createResult({
        cellReadingCount: 2,
        immediateContradictionCount: 1,
        lookaheadCount: 3,
      }),
    );

    expect(speed?.description).toContain(
      "盤面把握10秒 + 置く数字10個 × 3秒 + マスに入る数字から決める所2回 × 5秒 + 1つ先を読む所1回 × 10秒 + その先まで読む所3回 × 30秒",
    );
  });

  test("要らない読みの項を式に出さないこと", () => {
    const [speed] = getNumberSnakeScoreCriteria(withoutReadings);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 置く数字10個 × 3秒。",
    );
  });

  test("正確さは外した回数だけを減点し、置いた直後に消したときと、待ったと盤面を戻すの回数は引かないと言うこと", () => {
    const [, accuracy] = getNumberSnakeScoreCriteria(withoutReadings);

    expect(accuracy?.description).toContain(
      "30点から、外した回数1回につき5点を減らす。",
    );
    expect(accuracy?.description).toContain("置いた直後に消したときは数えない");
    expect(accuracy?.description).toContain(
      "「待った」と「盤面を戻す」の回数そのものは減点しない",
    );
  });
});
