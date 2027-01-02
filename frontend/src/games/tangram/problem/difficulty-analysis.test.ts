import { analyzeTangramDifficulty } from "@/games/tangram/problem/difficulty-analysis";
import researchCases from "@/games/tangram/problem/generation/research-candidate-cases.json";
import { parseTangramOutline } from "@/games/tangram/puzzle/notation";

describe("analyzeTangramDifficulty", () => {
  const silhouettes = researchCases.flatMap(({ outline, ...expected }) =>
    outline === null || expected.view === undefined
      ? []
      : [
          {
            seed: expected.seed,
            polygon: parseTangramOutline(outline),
            expected: {
              ...expected.view,
              readings: expected.readings,
              mistakes: expected.mistakes,
            },
          },
        ],
  );

  test.each(silhouettes)(
    "$seed の影の、問題の向きでの特徴が、調査と一致すること",
    ({ polygon, expected }) => {
      const view = analyzeTangramDifficulty(polygon).openViews().next().value!;
      const { readCorners, readKeenly, readSides, estimateMistakes, ...facts } =
        view;
      const measured = {
        ...facts,
        shortestEdge: Number(facts.shortestEdge.toFixed(4)),
        nearMissRatio: Number(facts.nearMissRatio.toFixed(4)),
        readings: {
          corners: readCorners(),
          keenCorners:
            expected.readings.keenCorners === null ? null : readKeenly(),
          sides: readSides(),
        },
        mistakes: estimateMistakes(),
      };

      expect(measured).toEqual(expected);
    },
  );
});
