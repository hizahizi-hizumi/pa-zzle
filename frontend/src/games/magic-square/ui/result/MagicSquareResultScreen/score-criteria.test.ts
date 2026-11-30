import type { MagicSquareResult } from "@/games/magic-square/play/use-magic-square-play";
import { getMagicSquareScoreCriteria } from "@/games/magic-square/ui/result/MagicSquareResultScreen/score-criteria";

describe("getMagicSquareScoreCriteria", () => {
  // 5×5 の空き15マスで、組を3か所で突き合わせ、そのうち1か所で3マスの組を読み、1回絞り直す問題。
  // 基準時間は 10秒 + 37.5秒 + 60秒 + 60秒 + 30秒 + 10秒 = 3分27.5秒。
  const readingResult: MagicSquareResult = {
    elapsedMs: 200_000,
    correctionCount: 1,
    undoCount: 0,
    restartCount: 0,
    workload: {
      cellCount: 25,
      emptyCellCount: 15,
      stuckPlaceCount: 3,
      tier3PlaceCount: 1,
      stuckSweepTotal: 4,
    },
    speedRule: { fullScoreMs: 207_500, zeroScoreMs: 415_000 },
    timeDeltaMs: -7_500,
    score: { total: 97, breakdown: { speed: 70, accuracy: 27 } },
  };
  // 4×4 の空き8マスで、1マス空きの列をたどるだけで解ける問題。基準時間は 10秒 + 24秒 + 32秒 = 1分6秒。
  const entryResult: MagicSquareResult = {
    ...readingResult,
    workload: {
      cellCount: 16,
      emptyCellCount: 8,
      stuckPlaceCount: 0,
      tier3PlaceCount: 0,
      stuckSweepTotal: 0,
    },
    speedRule: { fullScoreMs: 66_000, zeroScoreMs: 132_000 },
  };

  test("読みのある問題では、基準時間の式に組の突き合わせ・3マスの組・絞り直しの項とその説明を示すこと", () => {
    const [speed] = getMagicSquareScoreCriteria(readingResult);

    expect(speed?.description).toBe(
      "基準時間03:27.5以内で70点、06:55以上で0点、その間は時間に応じて減らす。基準時間は読み始め10秒 + 盤面25マス × 1.5秒 + 空き15マス × 4秒 + 組の突き合わせ3か所 × 20秒 + 3マスの組1か所 × 30秒 + 絞り直し1回 × 10秒。式の数はこの問題の盤面で決まり、解き方では変わらない。組の突き合わせは、1マスだけ空いた列では決まらず、2マス以上空いた列の足してちょうどの組を、交わる列の組と突き合わせて決める所。3マスの組は、そのうち3マス空いた列の組まで読んで決める所。絞り直しは、突き合わせても決まらず、残った候補で組を突き合わせ直す回数。",
    );
  });

  test("読みの無い問題では、基準時間の式に盤面と空きの項だけを示すこと", () => {
    const [speed] = getMagicSquareScoreCriteria(entryResult);

    expect(speed?.description).toContain(
      "基準時間は読み始め10秒 + 盤面16マス × 1.5秒 + 空き8マス × 4秒。式の数はこの問題の盤面で決まり、解き方では変わらない。",
    );
  });
});
