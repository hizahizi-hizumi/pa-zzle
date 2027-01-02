import { createTsumeReversiResult } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { getTsumeReversiScoreCriteria } from "@/games/tsume-reversi/ui/result/TsumeReversiResultScreen/score-criteria";

describe("getTsumeReversiScoreCriteria", () => {
  const result = createTsumeReversiResult(
    { elapsedMs: 60_000, wrongMoveCount: 1 },
    { blackTurnCount: 5 },
  );

  test("正確さは、はずれの手だけを減点すること", () => {
    const [accuracy] = getTsumeReversiScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "60点から、はずれの手1回につき15点を減らす。",
    );
  });

  test("速さは、黒の手の数から基準時間を求める式を言うこと", () => {
    const [, speed] = getTsumeReversiScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 黒の手5手 × 12秒。",
    );
  });
});
