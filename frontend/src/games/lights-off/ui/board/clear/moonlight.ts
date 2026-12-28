import { PLAY_GROUND_SPLIT_SLOPE } from "@/components/PlayGroundOverlay";
import type { LightsOffCellPosition } from "@/games/lights-off/puzzle/board";
import { LIGHT_SPREAD_TOTAL_MS } from "@/games/lights-off/ui/board/light-spread";
import { windowColors } from "@/games/lights-off/ui/window-colors";

/** 盤の幅を1として、盤の真ん中からの、帯の真ん中の始めと終わりのずれ。帯の全体が盤の外に出る。 */
const TRAVEL_FROM = -0.85;
const TRAVEL_TO = 0.85;

/** 最後の明かりが消え、全部の窓が暗くなったのを見せてから、月明かりを通す。 */
const DARKNESS_HOLD_MS = 280;
export const MOONLIGHT_START_MS = LIGHT_SPREAD_TOTAL_MS + DARKNESS_HOLD_MS;
export const MOONLIGHT_SWEEP_MS = 1000;

export const MOONLIGHT_OPACITY = 0.5;

export const moonlightKeyframes: Keyframe[] = [
  {
    opacity: MOONLIGHT_OPACITY,
    transform: `translateX(${TRAVEL_FROM * 100}%)`,
  },
  { opacity: MOONLIGHT_OPACITY, transform: `translateX(${TRAVEL_TO * 100}%)` },
];

const angleDeg = 90 - (Math.atan(1 / PLAY_GROUND_SPLIT_SLOPE) * 180) / Math.PI;

/** 帯の真ん中から、明るい所の端と、薄れて消える端まで。グラデーションの長さに対する割合。 */
const BRIGHT_HALF_WIDTH = 0.06;
const FADED_HALF_WIDTH = 0.11;

function formatStop(ratio: number): string {
  return `${ratio * 100}%`;
}

/** 背景の斜めの境目と同じ傾きの帯。盤と同じ大きさの要素に敷く。 */
export const MOONLIGHT_BACKGROUND = `linear-gradient(${angleDeg}deg, transparent ${formatStop(0.5 - FADED_HALF_WIDTH)}, ${windowColors.moonlight} ${formatStop(0.5 - BRIGHT_HALF_WIDTH)}, ${windowColors.moonlight} ${formatStop(0.5 + BRIGHT_HALF_WIDTH)}, transparent ${formatStop(0.5 + FADED_HALF_WIDTH)})`;

/** 帯の先から真ん中までの、横の長さ。盤の幅を1とする。 */
const FADED_HALF_SPAN = FADED_HALF_WIDTH * (1 + 1 / PLAY_GROUND_SPLIT_SLOPE);

/** 帯の先が、その窓の真ん中に届く時刻。 */
export function getMoonlightArrivalMs(
  size: number,
  { row, column }: LightsOffCellPosition,
): number {
  const x = (column + 0.5) / size - 0.5;
  const y = (row + 0.5) / size - 0.5;
  const offset = x - y / PLAY_GROUND_SPLIT_SLOPE;
  return (
    ((offset - FADED_HALF_SPAN - TRAVEL_FROM) / (TRAVEL_TO - TRAVEL_FROM)) *
    MOONLIGHT_SWEEP_MS
  );
}
