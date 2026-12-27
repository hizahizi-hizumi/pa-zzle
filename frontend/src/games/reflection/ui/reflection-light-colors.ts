/**
 * 光が通ったマスの面。
 *
 * - `passed`: 1回通ったマス
 * - `passed-again`: 2回通ったマスと、完成して灯ったマス
 */
export const reflectionLightColors = {
  passed:
    "color-mix(in oklab, var(--play-touch) 55%, var(--play-ground-color))",
  "passed-again": "var(--play-touch)",
} as const;
