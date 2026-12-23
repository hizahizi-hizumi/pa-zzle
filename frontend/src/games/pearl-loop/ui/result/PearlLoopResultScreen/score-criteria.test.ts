import { createPearlLoopResult } from "@/games/pearl-loop/play/use-pearl-loop-play";
import { getPearlLoopScoreCriteria } from "@/games/pearl-loop/ui/result/PearlLoopResultScreen/score-criteria";

describe("getPearlLoopScoreCriteria", () => {
  const result = createPearlLoopResult(
    { elapsedMs: 60_000, restartCount: 1, undoCount: 2 },
    { threadCount: 28, pearlCount: 10 },
  );

  test("速さだけを採点し、輪の糸と真珠の数から基準時間を求める式を言うこと", () => {
    const criteria = getPearlLoopScoreCriteria(result);

    expect(criteria).toHaveLength(1);
    expect(criteria[0]?.description).toContain(
      "盤面把握10秒 + 輪の糸28本 × 1.5秒 + 真珠10個 × 4秒",
    );
  });

  test("引き直し・×・待った・盤面を戻すでは減点しないと言うこと", () => {
    const [speed] = getPearlLoopScoreCriteria(result);

    expect(speed?.description).toContain(
      "糸の引き直し・×の付け外し・「待った」・「盤面を戻す」では減点しない。",
    );
  });
});
