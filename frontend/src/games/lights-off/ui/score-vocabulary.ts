export const LIGHTS_OFF_MARKED_CELL_LABEL = "押したマス";
export const LIGHTS_OFF_REMOVED_MARK_LABEL = "後から消した点";
export const LIGHTS_OFF_EXTRA_MARK_LABEL = "余分な点";

export function describeLightsOffMinimumPressCount(
  minimumPressCount: number,
): string {
  return `${minimumPressCount}マスで消える`;
}
