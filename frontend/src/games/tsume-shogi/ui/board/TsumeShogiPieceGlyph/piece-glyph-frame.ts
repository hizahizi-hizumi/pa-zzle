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
  // 駒の絵の上下には余白があるので、絵の本体が字と縁を除いた高さに収まる大きさまで広げる。
  choice:
    "aspect-[352/386] h-[min(78cqh,calc((100cqh-var(--promotion-label-size)-4px)/0.87))]",
  hand: "aspect-[352/386] h-(--hand-piece-size)",
  "hand-compact": "aspect-[352/386] h-[calc(var(--hand-piece-size)*0.84)]",
  movement: "aspect-[352/386] h-6",
} as const;

/** 座標は駒の絵の単位（升の幅・高さはTSUME_SHOGI_SQUARE_WIDTH/HEIGHT）、原点は升の中心。 */
export const pieceMotionAttribute = "data-piece-motion";
export const pieceMotionSelector = `[${pieceMotionAttribute}]`;

const LIFT_HEIGHT = 30;
const LIFT_SCALE = 1.14;

/** 升に置いた姿と、選んで持ち上げた姿。`offset` は、今の升からのずれ。 */
export function getPiecePose({
  lifted,
  offset = { x: 0, y: 0 },
}: {
  lifted: boolean;
  offset?: { x: number; y: number };
}): string {
  return `translate(${offset.x}px, ${offset.y - (lifted ? LIFT_HEIGHT : 0)}px) scale(${lifted ? LIFT_SCALE : 1})`;
}

export type TsumeShogiPieceGlyphSize = keyof typeof glyphSizeClassNames;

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
    bodyTransform: `scale(${PIECE_SCALE}) translate(0 ${-shape.height / 2})`,
    glyphTransform: `translate(0 ${glyphY})${defender ? " rotate(180)" : ""}`,
  };
}
