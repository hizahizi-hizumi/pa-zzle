import type { ZukanPieceShape } from "@/features/zukan/ui/zukan-piece-shape";

export const ZUKAN_PIECE_MATERIAL = {
  /** 画面の右を x、下を y、手前を z とする。 */
  lightDirection: { x: -0.42, y: -0.66, z: 0.62 },
  faceLight: 0.1,
  faceShade: 0.06,
  bevelWidth: 0.036,
  bevelLight: 0.34,
  bevelShade: 0.2,
  thickness: 0.1,
  sideDepth: 0.3,
  backDepth: 0.1,
  sheen: 0.1,
  windowGlow: 0.3,
  dropShadowOpacity: 0.1,
} as const;

type Point = { x: number; y: number };

function lightOnScreen(): Point {
  const { x, y } = ZUKAN_PIECE_MATERIAL.lightDirection;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

/** 平面と立体で揃えるため、マスの左上を原点、1辺を 1 とする座標を使う。 */
export function getZukanPieceLightAxis(): { from: Point; to: Point } {
  const light = lightOnScreen();
  // 1辺 1 の正方形の角まで届く長さ。
  const reach = (Math.abs(light.x) + Math.abs(light.y)) / 2;
  return {
    from: { x: 0.5 + light.x * reach, y: 0.5 + light.y * reach },
    to: { x: 0.5 - light.x * reach, y: 0.5 - light.y * reach },
  };
}

export const ZUKAN_PIECE_LIGHT_STOPS = [
  { offset: 0, color: "#fff", opacity: ZUKAN_PIECE_MATERIAL.faceLight },
  { offset: 0.5, color: "#fff", opacity: 0 },
  { offset: 0.5, color: "#000", opacity: 0 },
  { offset: 1, color: "#000", opacity: ZUKAN_PIECE_MATERIAL.faceShade },
] as const;

const PATH_POINT = /(-?\d*\.?\d+),(-?\d*\.?\d+)/g;

function translatePath(path: string, dx: number, dy: number): string {
  return path.replace(
    PATH_POINT,
    (_, x: string, y: string) =>
      `${Number((Number(x) + dx).toFixed(4))},${Number((Number(y) + dy).toFixed(4))}`,
  );
}

/**
 * 縁の稜線と陰の帯。輪郭と、ずらした輪郭を重ね、奇偶の規則で塗って、輪郭の中に収めると、
 * ずらした向きと反対を向く辺にだけ帯が残る。辺の向きに応じて帯の幅が変わるので、曲がったタブの縁も光の向きに沿う。
 */
function bevelBand(path: string, sign: 1 | -1) {
  const light = lightOnScreen();
  const lead = Math.max(Math.abs(light.x), Math.abs(light.y));
  const { bevelWidth } = ZUKAN_PIECE_MATERIAL;
  const dx = (sign * bevelWidth * -light.x) / lead;
  const dy = (sign * bevelWidth * -light.y) / lead;
  return `${path} ${translatePath(path, dx, dy)}`;
}

export type ZukanPieceLayer =
  | { kind: "face"; d: string }
  | { kind: "light"; d: string }
  | { kind: "bevel-light"; d: string; opacity: number }
  | { kind: "bevel-shade"; d: string; opacity: number };

export function listZukanPieceLayers(path: string): ZukanPieceLayer[] {
  const { bevelLight, bevelShade } = ZUKAN_PIECE_MATERIAL;
  return [
    { kind: "face", d: path },
    { kind: "light", d: path },
    { kind: "bevel-light", d: bevelBand(path, 1), opacity: bevelLight },
    { kind: "bevel-shade", d: bevelBand(path, -1), opacity: bevelShade },
  ];
}

type ZukanSheetLine = {
  color: string;
  width: number;
  offset: Point;
};

/**
 * 台紙に収まったピースと空き枠の線。キャンバスと SVG で同じ順に重ねる。
 * 隣り合うマスは同じ辺をそれぞれ引くので、台紙の中の線は、この濃さが2回重なって見える。
 */
export const ZUKAN_SHEET_MATERIAL = {
  boardColor: "#e4e8ea",
  attemptedColor: "rgb(48 64 78 / 0.13)",
  slotLines: [
    {
      color: "rgb(255 255 255 / 0.85)",
      width: 0.034,
      offset: { x: 0.022, y: 0.032 },
    },
    { color: "rgb(48 64 78 / 0.23)", width: 0.034, offset: { x: 0, y: 0 } },
  ],
  pieceShadows: [
    { color: "rgb(25 34 42 / 0.1)", offset: { x: 0.055, y: 0.085 } },
    { color: "rgb(25 34 42 / 0.22)", offset: { x: 0.025, y: 0.04 } },
  ],
  pieceSeam: {
    color: "rgb(16 26 44 / 0.26)",
    width: 0.024,
    offset: { x: 0, y: 0 },
  },
} as const satisfies {
  boardColor: string;
  attemptedColor: string;
  slotLines: readonly ZukanSheetLine[];
  pieceShadows: readonly { color: string; offset: Point }[];
  pieceSeam: ZukanSheetLine;
};

export const ZUKAN_SHEET_PIECE_LIGHT_ID = "zukan-sheet-piece-light";

export function getZukanSheetPieceClipId(shape: ZukanPieceShape): string {
  return `zukan-sheet-piece-clip-${shape.replaceAll(",", "_")}`;
}

function escapeAttribute(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
}

function drawZukanPieceLightGradient(id: string): string {
  const { from, to } = getZukanPieceLightAxis();
  const stops = ZUKAN_PIECE_LIGHT_STOPS.map(
    ({ offset, color, opacity }) =>
      `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`,
  ).join("");
  return `<linearGradient id="${escapeAttribute(id)}" gradientUnits="userSpaceOnUse" x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}">${stops}</linearGradient>`;
}

export function drawZukanPieceSvgContent({
  path,
  idPrefix,
  face,
}: {
  path: string;
  idPrefix: string;
  face: string;
}): string {
  const clipId = `${idPrefix}-clip`;
  const lightId = `${idPrefix}-light`;
  const layers = listZukanPieceLayers(path)
    .map((layer) => drawLayer(layer, { face, light: lightId }))
    .join("");
  return `<defs>${drawZukanPieceLightGradient(lightId)}<clipPath id="${escapeAttribute(clipId)}"><path d="${path}"/></clipPath></defs><g clip-path="url(#${escapeAttribute(clipId)})">${layers}</g>`;
}

function drawLayer(
  layer: ZukanPieceLayer,
  paints: { face: string; light: string },
): string {
  switch (layer.kind) {
    case "face":
      return `<path d="${layer.d}" fill="${paints.face}"/>`;
    case "light":
      return `<path d="${layer.d}" fill="url(#${escapeAttribute(paints.light)})"/>`;
    case "bevel-light":
      return `<path d="${layer.d}" fill="#fff" fill-opacity="${layer.opacity}" fill-rule="evenodd"/>`;
    case "bevel-shade":
      return `<path d="${layer.d}" fill="#000" fill-opacity="${layer.opacity}" fill-rule="evenodd"/>`;
  }
}

export const _private = { translatePath };
