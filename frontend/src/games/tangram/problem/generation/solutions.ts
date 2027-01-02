import {
  type Outline,
  readOutline,
} from "@/games/tangram/problem/generation/outline";
import type { PlacedPiece } from "@/games/tangram/problem/generation/placed-piece";
import { SilhouettePlacements } from "@/games/tangram/problem/generation/silhouette-placements";
import { SilhouetteReader } from "@/games/tangram/problem/generation/silhouette-reader";
import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";

export function listOutlineSolutions(outline: Outline): PlacedPiece[][] {
  const placements = new SilhouettePlacements(outline);
  return new SilhouetteReader(placements, {
    comparesSideLengths: false,
    reservesLastPieces: false,
    followLimit: 0,
  })
    .listSolutions()
    .map((solution) => solution.map((index) => placements.getPiece(index)));
}

/** 影を7枚で埋める置き方の全部。 */
export function listTangramSolutions(polygon: TangramPolygon): PlacedPiece[][] {
  return listOutlineSolutions(readOutline(polygon));
}
