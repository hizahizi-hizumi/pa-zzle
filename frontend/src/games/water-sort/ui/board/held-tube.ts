import type { CSSProperties } from "react";

/** 注ぎ元に選んだ試験管を持ち上げる高さ（px）。 */
export const HELD_TUBE_LIFT_PX = 20;
/** 持った試験管を、試験管ばさみの所を中心に左へ傾ける角度（度）と、その中心（試験管の箱に対する割合）。 */
export const HELD_TUBE_TILT_DEG = 3;
export const HELD_TUBE_TILT_ORIGIN = { x: 0.5, y: 0.08 } as const;

/** 持った試験管を、試験管ばさみの所を中心に少し傾ける。盤面と遊び方の図が、試験管を包む箱に当てる。 */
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
