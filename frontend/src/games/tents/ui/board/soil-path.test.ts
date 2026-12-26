import type { TentsLand } from "@/games/tents/ui/board/land";
import { createTentsSoilPath } from "@/games/tents/ui/board/soil-path";

describe("createTentsSoilPath", () => {
  const square = {
    topLeft: false,
    topRight: false,
    bottomRight: false,
    bottomLeft: false,
  };
  const soil: TentsLand = { kind: "soil", roundedCorners: square };
  const meadow: TentsLand = { kind: "meadow", roundedCorners: square };
  const cases = [
    [
      "空き地のマスだけを塗り、角の丸くない野原のマスは抜くこと",
      2,
      [meadow, soil, meadow, meadow],
      "M1 0L2 0L2 1L1 1z",
    ],
    [
      "空き地の丸い角だけを丸めること",
      1,
      [{ ...soil, roundedCorners: { ...square, topRight: true } }],
      "M0 0L0.76 0A0.24 0.24 0 0 1 1 0.24L1 1L0 1z",
    ],
    [
      "野原の丸い角ごとに、欠けた所を空き地で埋めること",
      1,
      [
        {
          ...meadow,
          roundedCorners: { ...square, topRight: true, bottomLeft: true },
        },
      ],
      "M1 0v0.24A0.24 0.24 0 0 0 0.76 0zM0 1v-0.24A0.24 0.24 0 0 0 0.24 1z",
    ],
  ] as const satisfies readonly (readonly [
    string,
    number,
    readonly TentsLand[],
    string,
  ])[];

  test.each(cases)("%s", (_, size, lands, expected) => {
    const path = createTentsSoilPath(size, lands);

    expect(path).toBe(expected);
  });
});
