export const HELD_TUBE_LIFT_PX = 16;
/** 手に取った試験管が持ち上がるまで。 */
export const HELD_TUBE_LIFT_MS = 160;

/** 選択解除直後は元の位置へ戻る遷移の途中なので、計算済みの値を読む。 */
export function readHeldTubeLiftY(bottle: HTMLElement): number {
  const translateY = getComputedStyle(bottle).translate.split(" ")[1];
  const value = translateY ? Number.parseFloat(translateY) : 0;
  return Number.isFinite(value) ? value : 0;
}
