import { V } from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { playPartStyles } from "@/components/play-part-styles";

export const parkingJamToneClassNames = {
  lotMark: playPartStyles.strongRule,
  /** 車が通れない、駐車場の縁と柱。 */
  obstacle: V === "now" || V === "4" ? "fill-play-wall" : "fill-play-line",
  floorLight: playPartStyles.touch,
  carWindow: "fill-play-own",
  /** 車体に沿う選択の線と見分けられるよう、車体との間に背景を空けて引く。 */
  focusRing:
    "fill-none stroke-ring stroke-[8px] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]",
  focusRingGap:
    "fill-play-ground stroke-play-ground stroke-[4px] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]",
  blockingVehicle:
    "pointer-events-none fill-none stroke-play-wrong [stroke-linejoin:round]",
  blockingObstacle: "pointer-events-none fill-play-wrong",
  directionButton: "fill-play-line",
  directionArrow:
    "fill-none stroke-play-touch stroke-2 [stroke-linecap:round] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]",
} as const;
