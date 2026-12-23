import reference from "@/games/skyscrapers/problem/generation/difficulty-reference.json";
import {
  type ReadingLimits,
  readSkyscrapers,
} from "@/games/skyscrapers/problem/generation/read-model";

// 期待値は導入調査の調査コードが書き出した値（difficulty-reference.json の source）。

describe("readSkyscrapers", () => {
  const limitCases = [
    [
      "1本の読みだけを重さの上限なしで使う",
      "lineOnly",
      { weightLimit: Number.POSITIVE_INFINITY, crossCheckRounds: 0 },
    ],
    [
      "重さ24までの1本の読みと突き合わせを使う",
      "withCrossCheck",
      { weightLimit: 24, crossCheckRounds: 1 },
    ],
  ] as const satisfies readonly (readonly [string, string, ReadingLimits])[];

  describe.each(limitCases)("%s場合", (_, key, limits) => {
    test("調査の200候補の全部で、止まった所の記録が一致すること", () => {
      const readings = reference.cases.map(({ clues }) =>
        readSkyscrapers(Array.from(clues, Number), limits),
      );

      expect(
        readings.map(({ solved, stalls }) => ({
          solved,
          stalls: stalls.map(
            ({ weight, rounds, openCellCount, effectiveCount }) => [
              weight,
              rounds,
              openCellCount,
              effectiveCount,
            ],
          ),
        })),
      ).toEqual(reference.cases.map((entry) => entry[key]));
    });
  });

  test("外の数字を満たす街が無ければ例外にすること", () => {
    const act = () =>
      readSkyscrapers([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], {
        weightLimit: 24,
        crossCheckRounds: 0,
      });

    expect(act).toThrow(RangeError);
  });
});
