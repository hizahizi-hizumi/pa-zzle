import { formatElapsedTime } from "@/lib/format-elapsed-time";
import {
  formatCountDelta,
  formatElapsedTimeDelta,
} from "@/lib/format-performance-delta";

describe("formatElapsedTimeDelta", () => {
  const cases = [
    ["基準と一致", 0, "±00:00"],
    ["基準より遅い", 10_000, "+00:10"],
    ["基準より速い", -65_000, "-01:05"],
    ["1秒未満だけ遅い", 500, "+00:00"],
    ["1秒未満だけ速い", -500, "-00:01"],
  ] as const;

  test.each(cases)(
    "基準時間との差に符号を付けること: %s",
    (_, timeDeltaMs, expected) => {
      const result = formatElapsedTimeDelta(timeDeltaMs);

      expect(result).toBe(expected);
    },
  );
});

describe("表示した経過時間と基準時間の差", () => {
  const fullScoreMs = 61_000;

  test.each([
    ["基準より速い", 50_400, "00:50", "-00:11"],
    ["1秒未満だけ速い", 60_600, "01:00", "-00:01"],
    ["基準より遅い", 95_400, "01:35", "+00:34"],
  ])("%s ときも、並べて引いた秒数と合うこと", (_, elapsedMs, time, delta) => {
    const displayedTime = formatElapsedTime(elapsedMs);
    const displayedDelta = formatElapsedTimeDelta(elapsedMs - fullScoreMs);

    expect(displayedTime).toBe(time);
    expect(displayedDelta).toBe(delta);
  });
});

describe("formatCountDelta", () => {
  const cases = [
    ["一致", 0, "±0"],
    ["多い", 12, "+12"],
    ["少ない", -3, "-3"],
  ] as const;

  test.each(cases)(
    "回数の差に符号を付けること: %s",
    (_, countDelta, expected) => {
      const result = formatCountDelta(countDelta);

      expect(result).toBe(expected);
    },
  );
});
