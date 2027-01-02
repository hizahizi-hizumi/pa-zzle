import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";

describe("getTentsClearStepCount", () => {
  const cases = [
    [2, 2],
    [6, 3],
    [16, 4],
    [21, 5],
    [30, 5],
  ] as const;

  test.each(cases)("%s 張りを %s 段に分けること", (tentCount, expected) => {
    const result = getTentsClearStepCount(tentCount);

    expect(result).toBe(expected);
  });
});
