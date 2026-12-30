import { createLightUpResult } from "@/games/light-up/play/use-light-up-play";
import { getLightUpScoreCriteria } from "@/games/light-up/ui/result/LightUpResultScreen/score-criteria";

function createResult(workload: {
  singleLookaheadStallCount: number;
  chainStallCount: number;
}) {
  return createLightUpResult(
    {
      elapsedMs: 60_000,
      removedBulbCount: 1,
      restartCount: 1,
      undoCount: 2,
      inputCount: 12,
    },
    { whiteCellCount: 28, basicRoundCount: 5, ...workload },
  );
}

describe("getLightUpScoreCriteria", () => {
  test("正確さは外したカメラだけを減点し、ほかの床か盤面を戻すを押した後に消えたカメラを数え、その前にカメラへ戻せば数えないと言うこと", () => {
    const [accuracy] = getLightUpScoreCriteria(
      createResult({ singleLookaheadStallCount: 0, chainStallCount: 0 }),
    );

    expect(accuracy?.description).toContain(
      "60点から、外したカメラ1台につき5点を減らす。",
    );
    expect(accuracy?.description).toContain(
      "カメラを置いてほかの床か「盤面を戻す」を押した後に消えたカメラの数",
    );
    expect(accuracy?.description).toContain(
      "置いてすぐ同じ床を押すか「待った」で消したカメラと、消した後ほかの床を押す前にカメラに戻した分は数えない",
    );
    expect(accuracy?.description).toContain(
      "「待った」と「盤面を戻す」の回数そのものは減点しない",
    );
  });

  test("速さは床・探し直す回数・先を読む所から基準時間を求める式を言うこと", () => {
    const [, speed] = getLightUpScoreCriteria(
      createResult({ singleLookaheadStallCount: 2, chainStallCount: 1 }),
    );

    expect(speed?.description).toContain(
      "盤面把握10秒 + 床28マス × 2秒 + 決められる所を探し直す5回 × 3秒 + 1手先を読む所2回 × 15秒 + 2手先以上を読む所1回 × 25秒",
    );
  });

  test("先を読む所が無い問題では、その項を式に出さないこと", () => {
    const [, speed] = getLightUpScoreCriteria(
      createResult({ singleLookaheadStallCount: 0, chainStallCount: 0 }),
    );

    expect(speed?.description).not.toContain("先を読む所");
  });
});
