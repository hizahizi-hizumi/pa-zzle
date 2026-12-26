import { playPartStyles } from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

export const parkingJamToneClassNames = {
  curb: "fill-white",
  lotMark: "fill-none stroke-white",
  islandGreen: "fill-[#6fa36b]",
  carBody: cn(playPartStyles.touch, "fill-[#f0c04c]"),
  carWindow: "fill-[#36434c]",
  truckCab: cn(playPartStyles.touch, "fill-[#2f8a80]"),
  truckBox: cn(playPartStyles.touch, "fill-[#fbf6ea]"),
  focusRing:
    "fill-none stroke-ring stroke-[10px] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]",
  selectedRing:
    "fill-none stroke-play-selected stroke-[5px] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]",
  blockerMark: "pointer-events-none fill-none stroke-play-wrong",
  directionArrow:
    "fill-none stroke-play-own stroke-2 [stroke-linecap:round] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]",
} as const;
