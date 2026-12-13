import type { CSSProperties } from "react";

export const HELD_TUBE_LIFT_PX = 20;
export const HELD_TUBE_TILT_DEG = 3;
export const HELD_TUBE_TILT_ORIGIN = { x: 0.5, y: 0.08 } as const;

export function getHeldTubeTiltStyle(held: boolean): CSSProperties {
  return {
    transformOrigin: `${HELD_TUBE_TILT_ORIGIN.x * 100}% ${HELD_TUBE_TILT_ORIGIN.y * 100}%`,
    rotate: held ? `${-HELD_TUBE_TILT_DEG}deg` : "0deg",
  };
}

/**
 * 盤面の試験管を今持ち上げている量（px、上が負）。持ち上げは CSS の `translate` で行い、
 * 選択を外した直後は置かれている位置へ戻る遷移の途中にあるので、計算済みの値を読む。
 */
export function readHeldTubeLiftY(bottle: HTMLElement): number {
  const translateY = getComputedStyle(bottle).translate.split(" ")[1];
  const value = translateY ? Number.parseFloat(translateY) : 0;
  return Number.isFinite(value) ? value : 0;
}

/** `getHeldTubeTiltStyle` を当てた箱を今傾けている角度（度）。持つ・離す遷移の途中でも、計算済みの値を読む。 */
export function readHeldTubeTiltDeg(tube: HTMLElement): number {
  const { rotate } = getComputedStyle(tube);
  const value = rotate.endsWith("deg") ? Number.parseFloat(rotate) : 0;
  return Number.isFinite(value) ? value : 0;
}
