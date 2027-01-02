import {
  calculateWadoKaichinPlayScore,
  calculateWadoKaichinSpeedScoreRule,
  calculateWadoKaichinTimeDeltaMs,
} from "@/games/wado-kaichin/score";

const workload = { earliestRank: 2, secondRank: 4, fewestContinuationCount: 6 };

describe("calculateWadoKaichinSpeedScoreRule", () => {
  test("答えの思いつきにくさから基準時間を決め、その5倍を0点にすること", () => {
    const rule = calculateWadoKaichinSpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 25_600, zeroScoreMs: 128_000 });
  });

  test.each([
    ["答えがいちばん早く浮かぶ漢字でも後に出る", { earliestRank: 3 }, 28_200],
    ["ほかの漢字で答えが後に出る", { secondRank: 5 }, 26_600],
    ["続く字が多い", { fewestContinuationCount: 7 }, 26_500],
  ])("%s 問題ほど、基準時間を長くすること", (_, harder, expected) => {
    const rule = calculateWadoKaichinSpeedScoreRule({ ...workload, ...harder });

    expect(rule.fullScoreMs).toBe(expected);
  });
});

describe("calculateWadoKaichinPlayScore", () => {
  test.each([
    ["基準時間ちょうどで、合わない字を入れない", 25_600, 0, 80, 20],
    ["合わない字を1字だけ入れた", 25_600, 1, 80, 15],
    ["基準時間の3倍かかった", 76_800, 0, 40, 20],
    ["合わない字を何字入れても、正確さの分だけが減る", 25_600, 9, 80, 0],
    ["基準時間の5倍かかった", 128_000, 0, 0, 20],
  ])(
    "%s プレイを、速さと正確さの点にすること",
    (_, elapsedMs, mismatchedKanjiCount, speed, accuracy) => {
      const score = calculateWadoKaichinPlayScore({
        elapsedMs,
        mismatchedKanjiCount,
        workload,
      });

      expect(score).toEqual({
        total: speed + accuracy,
        breakdown: { speed, accuracy },
      });
    },
  );

  test("見比べて1回で当てると、思い浮かんだ字を順に入れて少し早く当てるより高い点にすること", () => {
    const compared = calculateWadoKaichinPlayScore({
      elapsedMs: 32_000,
      mismatchedKanjiCount: 0,
      workload,
    });
    const tried = calculateWadoKaichinPlayScore({
      elapsedMs: 26_000,
      mismatchedKanjiCount: 3,
      workload,
    });

    expect(compared.total).toBeGreaterThan(tried.total);
  });
});

describe("calculateWadoKaichinTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateWadoKaichinTimeDeltaMs({
      elapsedMs: 20_000,
      workload,
    });

    expect(delta).toBe(-5_600);
  });
});
