import {
  calculateKotobaAtePlayScore,
  calculateKotobaAteSpeedScoreRule,
  calculateKotobaAteTimeDeltaMs,
} from "@/games/kotoba-ate/score";

const targetGuessCount = 4;
const fullScoreMs = 210_000;

describe("calculateKotobaAteSpeedScoreRule", () => {
  test("目安の回数から基準時間を決め、その3倍を0点にすること", () => {
    const rule = calculateKotobaAteSpeedScoreRule(targetGuessCount);

    expect(rule).toEqual({ fullScoreMs, zeroScoreMs: 630_000 });
  });
});

describe("calculateKotobaAtePlayScore", () => {
  test.each([
    ["目安より早く当てる", 1, 80],
    ["目安の回数で当てる", 4, 80],
    ["目安を1回超えて当てる", 5, 70],
    ["目安を大きく超えて当てる", 13, 0],
  ])("%s と、効率をその点にすること", (_, guessCount, expected) => {
    const { breakdown } = calculateKotobaAtePlayScore({
      elapsedMs: fullScoreMs,
      guessCount,
      targetGuessCount,
    });

    expect(breakdown.efficiency).toBe(expected);
  });

  test.each([
    ["基準時間", fullScoreMs, 20],
    ["基準時間と0点の時間の間", 420_000, 10],
    ["0点の時間", 630_000, 0],
  ])("%s で当てると、速さをその点にすること", (_, elapsedMs, expected) => {
    const { breakdown } = calculateKotobaAtePlayScore({
      elapsedMs,
      guessCount: targetGuessCount,
      targetGuessCount,
    });

    expect(breakdown.speed).toBe(expected);
  });
});

describe("代表的なプレイ例", () => {
  test.each([
    ["目安の回数で、迷わず当てる", 4, 1, 100],
    ["答えを覚えた遊び直しで、1回で当てる", 1, 0.1, 100],
    ["目安の回数で、倍の時間をかけて考える", 4, 2, 90],
    ["目安の回数で、時間をとても長くかける", 4, 5, 80],
    ["目安を1回超える", 5, 1, 90],
    ["目安を2回超えて、最後の1回で当てる", 6, 1, 80],
    ["目安を2回超え、時間も倍かける", 6, 2, 70],
  ])(
    "%s プレイを、その評価点にすること",
    (_, guessCount, timeRatio, expected) => {
      const { total } = calculateKotobaAtePlayScore({
        elapsedMs: fullScoreMs * timeRatio,
        guessCount,
        targetGuessCount,
      });

      expect(total).toBe(expected);
    },
  );
});

describe("calculateKotobaAteTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const timeDeltaMs = calculateKotobaAteTimeDeltaMs({
      elapsedMs: 200_000,
      targetGuessCount,
    });

    expect(timeDeltaMs).toBe(-10_000);
  });
});
