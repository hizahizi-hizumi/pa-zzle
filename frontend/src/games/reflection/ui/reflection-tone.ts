import type { ReflectionPiece } from "@/games/reflection/puzzle/board";
import type { ReflectionOutcome } from "@/games/reflection/puzzle/laser";

export const reflectionToneClassNames = {
  laserText: "text-orange-600 dark:text-amber-400",
  laserLabel: "text-orange-700 dark:text-amber-400",
  clueMatchSurface: "bg-emerald-100 dark:bg-emerald-950",
  clueMatchSurfaceInteractive:
    "group-focus-visible:bg-emerald-200 group-enabled:group-hover:bg-emerald-200 group-enabled:group-active:bg-emerald-200 dark:group-focus-visible:bg-emerald-900 dark:group-enabled:group-hover:bg-emerald-900 dark:group-enabled:group-active:bg-emerald-900",
  clueMatchLabel: "text-emerald-900 dark:text-emerald-200",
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
