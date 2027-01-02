import {
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { TangramProblem } from "@/games/tangram/problem/problem";
import {
  getTangramPiecePolygon,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";

/** `hiddenCornerCount` は、7枚の角の数から、影の輪郭に見える角の数を引いた数。輪郭から向きや置き場所を読み取れない角の多さを表す。 */
export type TangramWorkload = { hiddenCornerCount: number };

const pieceCornerCount = tangramPieces.reduce(
  (sum, kind) =>
    sum + getTangramPiecePolygon(kind, { turn: 0, flipped: false }).length,
  0,
);

export function measureTangramWorkload({
  outline,
}: TangramProblem): TangramWorkload {
  return { hiddenCornerCount: pieceCornerCount - outline.length };
}

export function isTangramWorkload(value: unknown): value is TangramWorkload {
  return isRecordObject(value) && isNonNegativeInteger(value.hiddenCornerCount);
}
