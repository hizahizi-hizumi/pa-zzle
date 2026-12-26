import type { ReflectionPiece } from "@/games/reflection/puzzle/board";
import type { ReflectionOutcome } from "@/games/reflection/puzzle/laser";

export const reflectionToneClassNames = {
  laserText: "text-orange-600 dark:text-amber-400",
  laserLabel: "text-orange-800 dark:text-amber-400",
  clueMatchSurface: "bg-[#4f3f96]/20 dark:bg-[#4a4363]",
  clueMatchSurfaceInteractive:
    "group-focus-visible:bg-[#4f3f96]/30 group-enabled:group-hover:bg-[#4f3f96]/30 group-enabled:group-active:bg-[#4f3f96]/30 dark:group-focus-visible:bg-[#5a5277] dark:group-enabled:group-hover:bg-[#5a5277] dark:group-enabled:group-active:bg-[#5a5277]",
  clueMatchLabel: "text-[#544b7a] dark:text-[#cdc6de]",
} as const;

export const reflectionOutcomeToneClassNames = {
  exit: "text-blue-600 dark:text-blue-400",
  reflect: "text-pink-600 dark:text-pink-400",
  absorb: "text-violet-600 dark:text-violet-400",
} as const satisfies Record<ReflectionOutcome, string>;

const outcomeBarClassNames = {
  exit: "bg-blue-600 dark:bg-blue-400",
  reflect: "bg-pink-600 dark:bg-pink-400",
  absorb: "bg-violet-600 dark:bg-violet-400",
} as const satisfies Record<ReflectionOutcome, string>;

export const reflectionPieceToneClassNames = {
  slash: reflectionOutcomeToneClassNames.exit,
  backslash: reflectionOutcomeToneClassNames.exit,
  "vertical-double": reflectionOutcomeToneClassNames.reflect,
  "horizontal-double": reflectionOutcomeToneClassNames.reflect,
  reflector: reflectionOutcomeToneClassNames.reflect,
  "black-hole": reflectionOutcomeToneClassNames.absorb,
} as const satisfies Record<ReflectionPiece, string>;

export const reflectionPieceBarClassNames = {
  slash: outcomeBarClassNames.exit,
  backslash: outcomeBarClassNames.exit,
  "vertical-double": outcomeBarClassNames.reflect,
  "horizontal-double": outcomeBarClassNames.reflect,
  reflector: outcomeBarClassNames.reflect,
  "black-hole": outcomeBarClassNames.absorb,
} as const satisfies Record<ReflectionPiece, string>;

const mirrorGlassClassNames = {
  turning: "fill-blue-200",
  returning: "fill-pink-200",
} as const;

const mirrorSideClassNames = {
  turning: "fill-blue-900 dark:fill-blue-700",
  returning: "fill-pink-900 dark:fill-pink-700",
} as const;

export const reflectionMirrorSideClassNames = {
  slash: mirrorSideClassNames.turning,
  backslash: mirrorSideClassNames.turning,
  "vertical-double": mirrorSideClassNames.returning,
  "horizontal-double": mirrorSideClassNames.returning,
  reflector: mirrorSideClassNames.returning,
} as const satisfies Record<Exclude<ReflectionPiece, "black-hole">, string>;

export const reflectionMirrorGlassClassNames = {
  slash: mirrorGlassClassNames.turning,
  backslash: mirrorGlassClassNames.turning,
  "vertical-double": mirrorGlassClassNames.returning,
  "horizontal-double": mirrorGlassClassNames.returning,
  reflector: mirrorGlassClassNames.returning,
} as const satisfies Record<Exclude<ReflectionPiece, "black-hole">, string>;

export const reflectionBlackHoleClassNames = {
  slope: "fill-violet-800",
  bottom: "fill-violet-950",
} as const;

export const reflectionLightClassNames = {
  cell: "fill-amber-100 dark:fill-amber-950",
  cellPassedAgain: "fill-orange-200 dark:fill-orange-900",
  glow: "stroke-amber-300 dark:stroke-amber-700",
  spark: "stroke-amber-500 dark:stroke-amber-300",
} as const;

export const reflectionFrameClassNames = {
  bar: "fill-[#7d74a3] dark:fill-[#8d86a8]",
  side: "fill-[#4f4774] dark:fill-[#575073]",
  grid: "stroke-[#e3dfee] dark:stroke-[#3a3548]",
  tray: "border-[#7d74a3] bg-background shadow-[0_3px_0_#4f4774] dark:border-[#8d86a8] dark:shadow-[0_3px_0_#575073]",
} as const;
