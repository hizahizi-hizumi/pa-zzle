export const hitofudePuzzleToneClassNames = {
  pathColorVariables:
    "[--hitofude-puzzle-from:var(--color-cyan-600)] [--hitofude-puzzle-to:var(--color-violet-600)] [--hitofude-puzzle-cell:var(--color-stone-100)] dark:[--hitofude-puzzle-from:var(--color-cyan-400)] dark:[--hitofude-puzzle-to:var(--color-violet-400)] dark:[--hitofude-puzzle-cell:var(--color-stone-800)]",
  unvisitedCell: "fill-(--hitofude-puzzle-cell)",
  gridLine:
    "stroke-stone-300 stroke-(length:--border-width-normal) dark:stroke-stone-600",
  outline:
    "stroke-stone-800 stroke-(length:--border-width-strong) dark:stroke-stone-200",
  /** 阻まれたマスの×の縁取り。道の上でも×が読めるよう、マスの地の色で囲む。 */
  blockedMarkOutline: "stroke-(--hitofude-puzzle-cell)",
  /** 始点の印の縁取り。道の上でも印として浮くよう、マスの地の色で囲む。 */
  startMarkOutline: "stroke-(--hitofude-puzzle-cell)",
  deadEndHead: "fill-stone-800 dark:fill-stone-200",
  deadEndBar: "fill-(--hitofude-puzzle-cell)",
  clearTrace: "stroke-white/80 dark:stroke-white/70",
} as const;

const VISITED_CELL_TINT_PERCENT = 28;

export function getPathColor(progress: number): string {
  const toPercent = Math.round(Math.min(Math.max(progress, 0), 1) * 100);
  return `color-mix(in oklch, var(--hitofude-puzzle-to) ${toPercent}%, var(--hitofude-puzzle-from))`;
}

export function getVisitedCellColor(progress: number): string {
  // 無彩色の地と oklch で混ぜると色相が回って濁るので、地との混ぜ合わせは oklab で行う。
  return `color-mix(in oklab, ${getPathColor(progress)} ${VISITED_CELL_TINT_PERCENT}%, var(--hitofude-puzzle-cell))`;
}
