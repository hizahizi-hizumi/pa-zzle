import { isNaturalPlayOftenCleared } from "@/games/shuttle-parking/problem/generation/natural-play-sample";
import {
  listShuttleParkingPoolEntries,
  restoreShuttleParkingSeed,
} from "@/games/shuttle-parking/problem/problem-pool";

describe("isNaturalPlayOftenCleared", () => {
  test.each([
    ["1", "自然な手でほとんど解ける", true],
    ["5", "自然な手でほとんど手詰まりになる", false],
  ] as const)("レベル%sの、%s問題を見分けること", (level, _, expected) => {
    const judgements = listShuttleParkingPoolEntries(level)
      .slice(0, 5)
      .map((seed) =>
        isNaturalPlayOftenCleared(
          restoreShuttleParkingSeed(seed).problem,
          seed,
        ),
      );

    expect(judgements).toEqual(judgements.map(() => expected));
  });
});
