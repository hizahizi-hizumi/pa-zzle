import type { CSSProperties } from "react";

/** 長さはすべて、盤面の幅を100とした値（cqw）。 */
export const BOARD_HEIGHT = 123.5;
/** 文字盤の上に、目標の札が飛び出す分の空き。文字盤の中の座標は、この下から数える。 */
export const DIAL_TOP = 5;
export const DIAL_CENTER = 50;

export const GEAR_RADIUS = 18;
export const GEAR_TOOTH_HEIGHT = 2.4;
export const GEAR_TEETH = 24;
export const PLATE_RADIUS = 11.7;
/** 噛み合う2枚の中心の間。 */
export const MESH_DISTANCE = 2 * (GEAR_RADIUS - GEAR_TOOTH_HEIGHT / 2);

/** 文字盤の中央に収まった歯車の倍率。四隅の8枚歯の小歯車とちょうど噛み合う。 */
export const SEATED_SCALE = 1.2;
export const PINION_TEETH = 8;
const PINION_PITCH_RADIUS =
  ((GEAR_RADIUS - GEAR_TOOTH_HEIGHT / 2) * SEATED_SCALE * PINION_TEETH) /
  GEAR_TEETH;
export const PINION_TOOTH_HEIGHT = GEAR_TOOTH_HEIGHT * SEATED_SCALE;
export const PINION_RADIUS = PINION_PITCH_RADIUS + PINION_TOOTH_HEIGHT / 2;

const PLACE_OFFSET = 19;
const CARD_WIDTH = 48.5;
const CARD_HEIGHT = 36;

type Point = { x: number; y: number };

export const placeCenters: readonly Point[] = [0, 1, 2, 3].map((index) => ({
  x: DIAL_CENTER + (index % 2 === 0 ? -PLACE_OFFSET : PLACE_OFFSET),
  y: DIAL_CENTER + (index < 2 ? -PLACE_OFFSET : PLACE_OFFSET),
}));

export function getPlaceCenter(index: number): Point {
  return placeCenters[index] ?? { x: DIAL_CENTER, y: DIAL_CENTER };
}

/** 押せる範囲。歯車より横に広い。 */
export function getCardStyle(index: number): CSSProperties {
  const { y } = getPlaceCenter(index);
  return {
    left: `${index % 2 === 0 ? DIAL_CENTER - CARD_WIDTH : DIAL_CENTER}cqw`,
    top: `${y - CARD_HEIGHT / 2}cqw`,
    width: `${CARD_WIDTH}cqw`,
    height: `${CARD_HEIGHT}cqw`,
  };
}

/** 押せる範囲の中での歯車の中心。 */
export function getGearOffsetStyle(index: number): CSSProperties {
  const { x } = getPlaceCenter(index);
  const left = index % 2 === 0 ? DIAL_CENTER - CARD_WIDTH : DIAL_CENTER;
  return { left: `${x - left}cqw`, top: `${CARD_HEIGHT / 2}cqw` };
}

export function getOperatorStyle(index: number): CSSProperties {
  return {
    left: `${(index * (100 - 23)) / 3}cqw`,
    top: "106.5cqw",
    width: "23cqw",
    height: "17cqw",
  };
}

function polar(radius: number, angle: number): string {
  return `${(radius * Math.cos(angle)).toFixed(3)} ${(radius * Math.sin(angle)).toFixed(3)}`;
}

/** 歯の並んだ輪郭。右向き（0度）に歯の真ん中が来る。 */
export function getGearPath(
  radius: number,
  toothHeight: number,
  teeth: number,
): string {
  const root = radius - toothHeight;
  const pitch = (2 * Math.PI) / teeth;
  const points: string[] = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const middle = tooth * pitch;
    points.push(
      polar(root, middle - pitch * 0.31),
      polar(radius - toothHeight * 0.25, middle - pitch * 0.19),
      polar(radius, middle - pitch * 0.12),
      polar(radius, middle + pitch * 0.12),
      polar(radius - toothHeight * 0.25, middle + pitch * 0.19),
      polar(root, middle + pitch * 0.31),
    );
  }
  return `M${points.join("L")}Z`;
}

/** 輪と軸をつなぐ腕の間の抜き。 */
export function getCrossingsPath(
  inner: number,
  outer: number,
  count: number,
): string {
  const pitch = (2 * Math.PI) / count;
  const half = pitch * 0.36;
  return Array.from({ length: count }, (_, index) => {
    const middle = (index + 0.5) * pitch;
    return `M${polar(outer, middle - half)}A${outer} ${outer} 0 0 1 ${polar(outer, middle + half)}L${polar(inner, middle + half)}A${inner} ${inner} 0 0 0 ${polar(inner, middle - half)}Z`;
  }).join("");
}

/** 左上からの光の照り。向かい合う2つの扇で表す。 */
export function getSheenPath(radius: number): string {
  const wedge = (middle: number, half: number) =>
    `M0 0L${polar(radius, middle - half)}A${radius} ${radius} 0 0 1 ${polar(radius, middle + half)}Z`;
  const light = (-3 * Math.PI) / 4;
  return wedge(light, 0.42) + wedge(light + Math.PI, 0.3);
}
