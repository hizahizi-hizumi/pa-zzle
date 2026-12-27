import { createLineConnectResult } from "@/games/line-connect/play/use-line-connect-play";
import type { LineConnectSolveWorkload } from "@/games/line-connect/problem/problem";
import { getLineConnectScoreCriteria } from "@/games/line-connect/ui/result/LineConnectResultScreen/score-criteria";

function describeCriteria(workload: LineConnectSolveWorkload) {
  return getLineConnectScoreCriteria(
    createLineConnectResult(
      {
        elapsedMs: 130_000,
        rerouteCount: 2,
        undoCount: 1,
        restartCount: 0,
        inputCount: 20,
      },
      workload,
    ),
  );
}

describe("getLineConnectScoreCriteria", () => {
  test("速さは作業の量から決まる基準時間からの直線で、正確さは引き直し1回ごとの減点で説明すること", () => {
    const criteria = describeCriteria({
      cellCount: 49,
      lineCount: 6,
      readingCount: 7,
      lookaheadCount: 2,
    });

    expect(criteria).toEqual([
      {
        label: "速さ",
        description:
          "基準時間02:27以内で70点、07:21以上で0点、その間は時間に応じて減らす。基準時間は盤面把握10秒 + 49マス × 1秒 + 線6本 × 3秒 + 先を読む所5か所 × 8秒 + 線をたどって先まで読む所2か所 × 15秒。",
      },
      {
        label: "正確さ",
        description:
          "30点から、引き直し1回につき5点を減らす。引き直しは、つなぎ終えた線を別の道筋でつなぎ直した回数。つなぎ終える前に変えた線と、同じ道筋でつなぎ直した線は数えない。「待った」と「盤面を戻す」の回数そのものは減点しない。",
      },
    ]);
  });

  test("先を読む所が無い問題では、読む所の項を基準時間の説明に出さないこと", () => {
    const [speed] = describeCriteria({
      cellCount: 25,
      lineCount: 4,
      readingCount: 0,
      lookaheadCount: 0,
    });

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 25マス × 1秒 + 線4本 × 3秒。",
    );
  });
});
