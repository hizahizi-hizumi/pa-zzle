import { createPearlLoopResult } from "@/games/pearl-loop/play/use-pearl-loop-play";
import { getPearlLoopScoreCriteria } from "@/games/pearl-loop/ui/result/PearlLoopResultScreen/score-criteria";

describe("getPearlLoopScoreCriteria", () => {
  const performance = { elapsedMs: 60_000, restartCount: 1, undoCount: 2 };
  const workload = {
    threadCount: 28,
    pearlCount: 10,
    roundCount: 10,
    stallCount: 2,
    lookaheadCount: 0,
  };
  const result = createPearlLoopResult(performance, workload);

  test("速さだけを採点し、基準時間を求める式を言うこと", () => {
    const criteria = getPearlLoopScoreCriteria(result);

    expect(criteria).toHaveLength(1);
    expect(criteria[0]?.description).toContain(
      "基準時間は盤面把握10秒 + 輪の糸28本 × 1秒 + 真珠10個 × 1.5秒 + 決められる所を探し直す10回 × 2.5秒 + つながりまで見る所2回 × 6秒。",
    );
  });

  test("先読みの要る問題では、先を読む所をつながりまで見る所と分けて言うこと", () => {
    const [speed] = getPearlLoopScoreCriteria(
      createPearlLoopResult(performance, {
        ...workload,
        stallCount: 5,
        lookaheadCount: 2,
      }),
    );

    expect(speed?.description).toContain(
      "つながりまで見る所3回 × 6秒 + 先を読む所2回 × 30秒。",
    );
  });

  test("基本の読みだけで進む問題では、止まる所の項を言わないこと", () => {
    const [speed] = getPearlLoopScoreCriteria(
      createPearlLoopResult(performance, { ...workload, stallCount: 0 }),
    );

    expect(speed?.description).toContain(
      "決められる所を探し直す10回 × 2.5秒。",
    );
  });

  test("引き直し・×・待った・盤面を戻すでは減点しないと言うこと", () => {
    const [speed] = getPearlLoopScoreCriteria(result);

    expect(speed?.description).toContain(
      "糸の引き直し・×の付け外し・「待った」・「盤面を戻す」では減点しない。",
    );
  });
});
