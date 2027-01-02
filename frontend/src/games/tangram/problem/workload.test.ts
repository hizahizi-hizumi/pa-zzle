import { isTangramWorkload } from "@/games/tangram/problem/workload";

describe("isTangramWorkload", () => {
  const cases = [
    ["置き違える枚数の見込みがある値", { expectedMisplacementCount: 1 }, true],
    ["見込みが0の値", { expectedMisplacementCount: 0 }, false],
    ["見込みの無い値", {}, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const accepted = isTangramWorkload(value);

    expect(accepted).toBe(expected);
  });
});
