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
    ["目安より早く当てる", 1, 70],
    ["目安の回数で当てる", 4, 70],
    ["目安を1回超えて当てる", 5, 55],
    ["目安を大きく超えて当てる", 9, 0],
  ])("%s と、効率をその点にすること", (_, guessCount, expected) => {
    const { breakdown } = calculateKotobaAtePlayScore({
      elapsedMs: fullScoreMs,
      guessCount,
      targetGuessCount,
    });

    expect(breakdown.efficiency).toBe(expected);
  });

  test.each([
    ["基準時間", fullScoreMs, 30],
    ["基準時間と0点の時間の間", 420_000, 15],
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

describe("calculateKotobaAteTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const timeDeltaMs = calculateKotobaAteTimeDeltaMs({
      elapsedMs: 200_000,
      targetGuessCount,
    });

    expect(timeDeltaMs).toBe(-10_000);
  });
});
