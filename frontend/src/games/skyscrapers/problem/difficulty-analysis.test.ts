import { analyzeSkyscrapersReading } from "@/games/skyscrapers/problem/difficulty-analysis";
import reference from "@/games/skyscrapers/problem/generation/difficulty-reference.json";

/** 期待値の割合は小数3桁に丸めてある。1マス分の違い（0.02 以上）は見分ける。 */
function closeToRounded(ratio: number): number {
  return expect.closeTo(ratio, 2);
}

// 期待値は導入調査の調査コードが書き出した値（difficulty-reference.json の source）で、形の読みを使わない読み方のもの。
describe("analyzeSkyscrapersReading", () => {
  test("調査の200候補の全部で、特徴が一致すること", () => {
    const features = reference.cases.map(({ clues }) => {
      const analysis = analyzeSkyscrapersReading(
        Array.from(clues, Number),
        "both-sides",
      );
      return analysis.status === "analyzed" ? analysis.features : null;
    });

    expect(features).toEqual(
      reference.cases.map(
        ({ features: expected }) =>
          expected && {
            ...expected,
            patternStallCount: 0,
            entryRatio: closeToRounded(expected.entryRatio),
            lastClueOpenRatio: closeToRounded(expected.lastClueOpenRatio),
            idleLineRatio: closeToRounded(expected.idleLineRatio),
          },
      ),
    );
  });
});
