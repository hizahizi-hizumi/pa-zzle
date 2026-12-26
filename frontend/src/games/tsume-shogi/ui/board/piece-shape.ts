import type { TsumeShogiPieceType } from "@/games/tsume-shogi/puzzle/position";

/** 盤と駒の寸法・座標は0.1mm単位。 */
export const TSUME_SHOGI_SQUARE_WIDTH = 352;
export const TSUME_SHOGI_SQUARE_HEIGHT = 386;

const BASE_ANGLE_DEGREES = 81;
const APEX_ANGLE_DEGREES = 144;

type PieceBody = { height: number; width: number };

const kingBody = { height: 315, width: 280 };
const rookBody = { height: 305, width: 270 };
const goldBody = { height: 295, width: 260 };
const knightBody = { height: 285, width: 250 };
const lanceBody = { height: 280, width: 230 };
const pawnBody = { height: 270, width: 225 };

const pieceBodies = {
  king: kingBody,
  rook: rookBody,
  bishop: rookBody,
  dragon: rookBody,
  horse: rookBody,
  gold: goldBody,
  silver: goldBody,
  promSilver: goldBody,
  knight: knightBody,
  promKnight: knightBody,
  lance: lanceBody,
  promLance: lanceBody,
  pawn: pawnBody,
  promPawn: pawnBody,
} as const satisfies Record<TsumeShogiPieceType, PieceBody>;

/** 幅の狭い頂点側を避けるため字を底へ寄せる。字形生成のscripts/assets/tsume_shogi_glyph_paths.pyと同じ値にする。 */
const GLYPH_CENTER_RATIO = 0.55;

type Point = readonly [x: number, y: number];

function createOutline({ height, width }: PieceBody): Point[] {
  const baseSlope = 1 / Math.tan((BASE_ANGLE_DEGREES * Math.PI) / 180);
  const roofSlope = Math.tan(
    ((180 - APEX_ANGLE_DEGREES) / 2) * (Math.PI / 180),
  );
  const shoulderFromBase =
    (height - (width / 2) * roofSlope) / (1 - baseSlope * roofSlope);
  const shoulderX = width / 2 - baseSlope * shoulderFromBase;
  const shoulderY = height - shoulderFromBase;
  return [
    [0, 0],
    [shoulderX, shoulderY],
    [width / 2, height],
    [-width / 2, height],
    [-shoulderX, shoulderY],
  ];
}

function toPath(points: readonly Point[]): string {
  return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
}

function flip(points: readonly Point[], height: number): Point[] {
  return points.map(([x, y]) => [x, height - y]);
}

export type TsumeShogiPieceShape = {
  height: number;
  outline: string;
  defenderOutline: string;
  glyphCenterY: number;
};

function createPieceShape(type: TsumeShogiPieceType): TsumeShogiPieceShape {
  const body = pieceBodies[type];
  const outline = createOutline(body);
  return {
    height: body.height,
    outline: toPath(outline),
    defenderOutline: toPath(flip(outline, body.height)),
    glyphCenterY: body.height * GLYPH_CENTER_RATIO,
  };
}

export const tsumeShogiPieceShapes = Object.fromEntries(
  Object.keys(pieceBodies).map((type) => [
    type,
    createPieceShape(type as TsumeShogiPieceType),
  ]),
) as Record<TsumeShogiPieceType, TsumeShogiPieceShape>;
