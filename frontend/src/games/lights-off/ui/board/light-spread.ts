import type { LightsOffCellPosition } from "@/games/lights-off/puzzle/board";
import { MOTION_EASING } from "@/lib/motion";

export const LIGHT_SPREAD_MS = 120;

/** 隣のマスの、押したマスからいちばん遠い角まで届く半径。 */
const WHOLE_RADIUS = "160%";

/** 押したマスの真ん中を中心にした1つの円が、点くときは広がり、消えるときは縮む。 */
export function animateLightSpread(
  lightLayer: Element,
  cell: LightsOffCellPosition,
  pressed: LightsOffCellPosition,
  lit: boolean,
): Animation | null {
  const center = `${(pressed.column - cell.column) * 100 + 50}% ${(pressed.row - cell.row) * 100 + 50}%`;
  const small = { opacity: 1, clipPath: `circle(0% at ${center})` };
  const whole = {
    opacity: 1,
    clipPath: `circle(${WHOLE_RADIUS} at ${center})`,
  };
  return (
    lightLayer.animate?.(lit ? [small, whole] : [whole, small], {
      duration: LIGHT_SPREAD_MS,
      easing: MOTION_EASING.standard,
    }) ?? null
  );
}
