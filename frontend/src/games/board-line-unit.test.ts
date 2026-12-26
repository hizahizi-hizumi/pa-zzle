import { getBoardLineUnit } from "@/games/board-line-unit";

describe("getBoardLineUnit", () => {
  const cases = [
    ["マスだけの盤の幅を345に分ける", { columnCount: 6 }, 6 / 345],
    [
      "左右の余白を除いた幅に、マスを並べる",
      { columnCount: 6, marginUnits: 7 },
      6 / 331,
    ],
    [
      "図の座標でのマスの一辺に合わせる",
      { columnCount: 6, cellSize: 100 },
      600 / 345,
    ],
    [
      "問題より狭い盤では、いちばん狭い問題の盤とそろえる",
      { columnCount: 3 },
      5 / 345,
    ],
  ] as const;

  test.each(cases)("%sこと", (_, options, expected) => {
    const unit = getBoardLineUnit({ minimumColumnCount: 5, ...options });

    expect(unit).toBeCloseTo(expected);
  });
});
