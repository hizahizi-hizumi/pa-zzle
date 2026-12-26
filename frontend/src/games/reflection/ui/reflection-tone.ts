import type { ReflectionPiece } from "@/games/reflection/puzzle/board";
import type { ReflectionOutcome } from "@/games/reflection/puzzle/laser";

export const reflectionOutcomeToneClassNames = {
  exit: "text-[#1a5cc8]",
  reflect: "text-[#cc1466]",
  absorb: "text-[#6a2bc4]",
} as const satisfies Record<ReflectionOutcome, string>;

const mirrorClassNames = {
  turning: "fill-[#cfe2fb] stroke-[#1a5cc8]",
  returning: "fill-[#fbd3e3] stroke-[#cc1466]",
} as const;

export const reflectionPieceClassNames = {
  slash: mirrorClassNames.turning,
  backslash: mirrorClassNames.turning,
  "vertical-double": mirrorClassNames.returning,
  "horizontal-double": mirrorClassNames.returning,
  reflector: mirrorClassNames.returning,
  "black-hole": "fill-[#6a2bc4]",
} as const satisfies Record<ReflectionPiece, string>;

export const reflectionLightClassNames = {
  ray: "stroke-[#b84a00]",
  clearRay: "stroke-orange-600",
  clearGlow: "stroke-amber-300",
  arrow: "fill-[#b84a00]",
  entryFace: "bg-[#b84a00]",
  countOnEntryFace: "bg-[#fdf0bd] text-[#8a3500]",
  countOnGround: "text-[#8a3500]",
  cell: "fill-[#fdf0bd]",
  cellPassedAgain: "fill-[#f8d583]",
  spark: "stroke-amber-500",
} as const;

export const reflectionFrameClassName =
  "fill-[color-mix(in_oklab,var(--play-line-color)_40%,var(--play-board))]";
