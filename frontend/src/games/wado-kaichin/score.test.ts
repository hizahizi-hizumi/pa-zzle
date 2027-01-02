import {
  calculateWadoKaichinPlayScore,
  calculateWadoKaichinTimeDeltaMs,
} from "@/games/wado-kaichin/score";

describe("calculateWadoKaichinPlayScore", () => {
  test.each([
    ["基準時間ちょうどで、合わない字を入れない", 30_000, 0, 80, 20],
    ["基準時間の3倍かかり、合わない字を1字入れた", 90_000, 1, 40, 15],
    ["合わない字を何字入れても、正確さの分だけが減る", 30_000, 9, 80, 0],
    ["基準時間の5倍かかった", 150_000, 0, 0, 20],
  ])(
    "%s プレイを、速さと正確さの点にすること",
    (_, elapsedMs, mismatchedKanjiCount, speed, accuracy) => {
      const score = calculateWadoKaichinPlayScore({
        elapsedMs,
        mismatchedKanjiCount,
      });

      expect(score).toEqual({
        total: speed + accuracy,
        breakdown: { speed, accuracy },
      });
    },
  );
});

describe("calculateWadoKaichinTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateWadoKaichinTimeDeltaMs(20_000);

    expect(delta).toBe(-10_000);
  });
});
