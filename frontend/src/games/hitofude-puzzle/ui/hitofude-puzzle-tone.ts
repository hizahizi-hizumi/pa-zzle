/** 夜の紫の盤を、光の線がなぞる。地は `HitofudePuzzleGround`。 */
export const hitofudePuzzleToneClassNames = {
  pathColorVariables:
    "[--hitofude-puzzle-from:#22d3ee] [--hitofude-puzzle-to:#c084fc] [--hitofude-puzzle-cell:#41356f]",
  unvisitedCell: "fill-(--hitofude-puzzle-cell)",
  gridLine: "stroke-[#584a8c] stroke-(length:--border-width-normal)",
  outline: "stroke-[#cfc6f5] stroke-(length:--border-width-strong)",
  /** 阻まれたマスの×の縁取り。道の上でも×が読めるよう、マスの地の色で囲む。 */
  blockedMarkOutline: "stroke-(--hitofude-puzzle-cell)",
  /** 始点の印の縁取り。道の上でも印として浮くよう、マスの地の色で囲む。 */
  startMarkOutline: "stroke-(--hitofude-puzzle-cell)",
  deadEndHead: "fill-[#f3f0ff]",
  deadEndBar: "fill-(--hitofude-puzzle-cell)",
  clearTrace: "stroke-white/80",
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
