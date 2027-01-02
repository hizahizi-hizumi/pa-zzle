import {
  addPoints,
  type TangramPoint,
  type TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import {
  getTangramPiecePolygon,
  type TangramOrientation,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";

/** `outline` は影の輪郭で、角だけを並べる。 */
export type TangramBoard = Readonly<{ outline: TangramPolygon }>;

/** `initialOrientations` は、手元に並ぶピースの始めの向き。`tangramPieces` と同じ順に並べる。 */
export type TangramSetup = TangramBoard &
  Readonly<{ initialOrientations: readonly TangramOrientation[] }>;

/** `position` は、影の座標での先頭の頂点の位置。手元にあれば `null`。 */
export type TangramPieceState = TangramOrientation &
  Readonly<{ position: TangramPoint | null }>;

/** `tangramPieces` と同じ順に並べる。 */
export type TangramState = readonly TangramPieceState[];

export function createInitialTangramState({
  initialOrientations,
}: TangramSetup): TangramState {
  return initialOrientations.map(({ turn, flipped }) => ({
    turn,
    flipped,
    position: null,
  }));
}

export function isInitialTangramState(
  { initialOrientations }: TangramSetup,
  state: TangramState,
): boolean {
  return state.every(
    ({ turn, flipped, position }, pieceIndex) =>
      position === null &&
      turn === initialOrientations[pieceIndex]!.turn &&
      flipped === initialOrientations[pieceIndex]!.flipped,
  );
}

/** 今の向きでの、先頭の頂点を原点に置いた形。 */
export function getTangramPieceShape(
  state: TangramState,
  pieceIndex: number,
): TangramPolygon {
  const kind = tangramPieces[pieceIndex];
  const piece = state[pieceIndex];
  if (kind === undefined || piece === undefined) {
    throw new RangeError(`Tangram has no piece ${pieceIndex}`);
  }
  return getTangramPiecePolygon(kind, piece);
}

export function placeTangramShape(
  shape: TangramPolygon,
  position: TangramPoint,
): TangramPolygon {
  return shape.map((point) => addPoints(point, position));
}

/** 影の上に置いてあるピースの、影の座標での形。手元にあれば `null`。 */
export function getPlacedTangramPolygon(
  state: TangramState,
  pieceIndex: number,
): TangramPolygon | null {
  const position = state[pieceIndex]?.position ?? null;
  return position === null
    ? null
    : placeTangramShape(getTangramPieceShape(state, pieceIndex), position);
}

export function listOtherPlacedTangramPolygons(
  state: TangramState,
  pieceIndex: number,
): TangramPolygon[] {
  return state.flatMap((_, otherIndex) => {
    const polygon =
      otherIndex === pieceIndex
        ? null
        : getPlacedTangramPolygon(state, otherIndex);
    return polygon === null ? [] : [polygon];
  });
}
