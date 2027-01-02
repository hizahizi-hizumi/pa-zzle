import { createTsumeReversiResult } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { getTsumeReversiScoreCriteria } from "@/games/tsume-reversi/ui/result/TsumeReversiResultScreen/score-criteria";

describe("getTsumeReversiScoreCriteria", () => {
  const result = createTsumeReversiResult(
    { elapsedMs: 60_000, wrongMoveCount: 1, undoCount: 1, restartCount: 0 },
    { blackTurnCount: 5, whiteReplyCount: 1, readMoveCount: 25 },
  );

  test("正確さは、はずれの手だけを減点すること", () => {
    const [accuracy] = getTsumeReversiScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "80点から、はずれの手1回につき25点を減らす。",
    );
  });

  test("速さは、基準時間と、それが何から決まるかを言うこと", () => {
    const [, speed] = getTsumeReversiScoreCriteria(result);

    expect(speed?.description).toContain("基準時間01:27以内で20点");
    expect(speed?.description).toContain(
      "黒と白が置く回数と、解き方を決めるまでに頭の中で試す手の多さ",
    );
  });
});
