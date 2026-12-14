import type {
  TsumeShogiPieceType,
  TsumeShogiSide,
} from "@/games/tsume-shogi/puzzle/position";
import {
  TSUME_SHOGI_SQUARE_HEIGHT,
  TSUME_SHOGI_SQUARE_WIDTH,
  type TsumeShogiPieceShape,
} from "@/games/tsume-shogi/ui/board/piece-shape";

export const promotedTypes: ReadonlySet<TsumeShogiPieceType> =
  new Set<TsumeShogiPieceType>([
    "dragon",
    "horse",
    "promSilver",
    "promKnight",
    "promLance",
    "promPawn",
  ]);

export const centeredSquareViewBox = `${-TSUME_SHOGI_SQUARE_WIDTH / 2} ${-TSUME_SHOGI_SQUARE_HEIGHT / 2} ${TSUME_SHOGI_SQUARE_WIDTH} ${TSUME_SHOGI_SQUARE_HEIGHT}`;

export const PIECE_SCALE = 1.1;

export const glyphSizeClassNames = {
  board: "size-full",
  choice: "mb-2 aspect-[352/386] h-[78%]",
  hand: "aspect-[352/386] h-10",
  movement: "aspect-[352/386] h-6",
} as const;

/** 座標は駒の絵の単位（升の幅・高さはTSUME_SHOGI_SQUARE_WIDTH/HEIGHT）、原点は升の中心。 */
export const pieceMotionAttribute = "data-piece-motion";
export const pieceMotionSelector = `[${pieceMotionAttribute}]`;

export type TsumeShogiPieceGlyphSize = keyof typeof glyphSizeClassNames;

const miniatureGlyphSizes: ReadonlySet<TsumeShogiPieceGlyphSize> = new Set([
  "movement",
]);

export function isMiniatureGlyphSize(size: TsumeShogiPieceGlyphSize): boolean {
  return miniatureGlyphSizes.has(size);
}

export type TsumeShogiPieceGlyphProps = {
  type: TsumeShogiPieceType;
  side: TsumeShogiSide;
  size: TsumeShogiPieceGlyphSize;
  lifted?: boolean;
  grainSeed?: string;
};

export function getPieceGlyphLayout(
  shape: TsumeShogiPieceShape,
  side: TsumeShogiSide,
) {
  const defender = side === "defender";
  const glyphY = defender
    ? shape.height - shape.glyphCenterY
    : shape.glyphCenterY;
  return {
    outline: defender ? shape.defenderOutline : shape.outline,
    face: defender ? shape.defenderFace : shape.face,
    solid: defender ? shape.defenderSolid : shape.solid,
    bodyTransform: `scale(${PIECE_SCALE}) translate(0 ${-shape.height / 2})`,
    glyphTransform: `translate(0 ${glyphY})${defender ? " rotate(180)" : ""}`,
  };
}
