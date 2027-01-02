import { createMatchstickResult } from "@/games/matchstick/play/use-matchstick-play";
import { getMatchstickScoreCriteria } from "@/games/matchstick/ui/result/MatchstickResultScreen/score-criteria";

describe("getMatchstickScoreCriteria", () => {
  const result = createMatchstickResult(
    { elapsedMs: 60_000, missedPlacementCount: 1 },
    { moveLimit: 2, calculationCount: 8.5 },
  );

  test("正確さは、本数を動かし終えても正しくならなかった回数だけを減点すること", () => {
    const [accuracy] = getMatchstickScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "60点から、ミス1回につき5点を減らす。ミスは、2本を動かし終えても正しい式にならなかった回数。",
    );
  });

  test("速さは、動かす本数と、確かめる式の数から基準時間を求める式を言うこと", () => {
    const [, speed] = getMatchstickScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は式の把握10秒 + 動かす棒2本 × 3秒 + 確かめる式8.5個 × 5秒。",
    );
  });
});
