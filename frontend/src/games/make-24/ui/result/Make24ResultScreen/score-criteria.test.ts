import { createMake24Result } from "@/games/make-24/play/use-make-24-play";
import { getMake24ScoreCriteria } from "@/games/make-24/ui/result/Make24ResultScreen/score-criteria";

describe("getMake24ScoreCriteria", () => {
  const result = createMake24Result({
    elapsedMs: 90_000,
    combinationCount: 5,
    undoCount: 2,
    restartCount: 0,
  });

  test("戻す操作では減点しないと示すこと", () => {
    const [speed] = getMake24ScoreCriteria(result);

    expect(speed?.description).toContain(
      "「待った」・「盤面を戻す」では減点しない。",
    );
  });
});
