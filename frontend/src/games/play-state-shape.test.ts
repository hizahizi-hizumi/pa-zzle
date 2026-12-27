import { matchesShapeOf } from "@/games/play-state-shape";

describe("matchesShapeOf", () => {
  const accepted = [
    ["値が見本と違う", { count: 0 }, { count: 3 }],
    ["見本に無い項目を持つ", { count: 0 }, { count: 3, extra: 1 }],
    ["見本が null の所に値がある", { selected: null }, { selected: 4 }],
    ["空の配列に中身が入った", { history: [] }, { history: [[1]] }],
    ["配列の長さが違う", [[1, 2], []], [[1], [2], []]],
    ["空のマスと埋まったマスが混じる", [1, null], [null, 2]],
    [
      "配列の中身が見本のどれかと同じ形の",
      [{ kind: "a" }, { size: 1 }],
      [{ size: 2 }],
    ],
  ] as const;

  test.each(accepted)("%sものを受け入れること", (_, sample, value) => {
    const matches = matchesShapeOf(sample, value);

    expect(matches).toBe(true);
  });

  const rejected = [
    ["項目が無い", { count: 0 }, {}],
    ["見本が null の項目が無い", { selected: null }, {}],
    ["数の所が null の", { count: 0 }, { count: null }],
    ["入れ子の項目が無い", { state: { cells: [] } }, { state: {} }],
    ["配列の中身の項目が無い", [{ size: 1 }], [{}]],
    ["配列の中身が null の", [[]], [null]],
    ["配列でない", [1], { 0: 1 }],
    ["配列の所が文字列の", [0], "00"],
  ] as const;

  test.each(rejected)("%sものを受け入れないこと", (_, sample, value) => {
    const matches = matchesShapeOf(sample, value);

    expect(matches).toBe(false);
  });
});
