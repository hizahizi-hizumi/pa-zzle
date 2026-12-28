export const LIGHTS_OFF_MARKED_CELL_LABEL = "印のマス";
export const LIGHTS_OFF_REMOVED_MARK_LABEL = "後から消した印";
export const LIGHTS_OFF_EXTRA_MARK_LABEL = "余分な印";
export const LIGHTS_OFF_IMAGINED_PRESS_LABEL = "確かめるマス";

export function describeLightsOffMinimumPressCount(
  minimumPressCount: number,
): string {
  return `${minimumPressCount}マスで消える`;
}
