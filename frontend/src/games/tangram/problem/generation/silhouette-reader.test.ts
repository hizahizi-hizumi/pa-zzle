import { readOutline } from "@/games/tangram/problem/generation/outline";
import researchCases from "@/games/tangram/problem/generation/research-candidate-cases.json";
import { SilhouettePlacements } from "@/games/tangram/problem/generation/silhouette-placements";
import { SilhouetteReader } from "@/games/tangram/problem/generation/silhouette-reader";
import { parseTangramOutline } from "@/games/tangram/puzzle/notation";

describe("SilhouetteReader", () => {
  const silhouettes = researchCases.flatMap(
    ({ seed, outline, positionCounts }) =>
      outline === null || positionCounts === undefined
        ? []
        : [
            {
              seed,
              placements: new SilhouettePlacements(
                readOutline(parseTangramOutline(outline)),
              ),
              positionCounts,
            },
          ],
  );

  test.each(silhouettes)(
    "$seed の影で、読み方ごとに調べる局面の数が、調査と一致すること",
    ({ placements, positionCounts }) => {
      const readers = {
        corners: new SilhouetteReader(placements, {
          comparesSideLengths: false,
          reservesLastPieces: false,
          followLimit: 3,
        }),
        keenCorners: new SilhouetteReader(placements, {
          comparesSideLengths: false,
          reservesLastPieces: true,
          followLimit: 5,
        }),
        sides: new SilhouetteReader(placements, {
          comparesSideLengths: true,
          reservesLastPieces: false,
          followLimit: 3,
        }),
      };
      readers.corners.listSolutions();
      for (const reader of Object.values(readers)) {
        reader.read();
      }
      const counts = {
        corners: readers.corners.positionCount,
        keenCorners: readers.keenCorners.positionCount,
        sides: readers.sides.positionCount,
      };

      expect(counts).toEqual(positionCounts);
    },
  );
});
