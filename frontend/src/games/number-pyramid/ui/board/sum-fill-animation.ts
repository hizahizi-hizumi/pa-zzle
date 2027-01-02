import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const FILL_ROW_INTERVAL_MS = 65;
const FILL_RISE_MS = 170;

/** すぐ下の段の2つから持ち上がってくるように、下から現す。 */
const riseKeyframes: Keyframe[] = [
  { opacity: 0, transform: "translateY(55%) scale(0.8)" },
  { opacity: 1, transform: "translateY(0) scale(1)" },
];

/** 1段目の数が現れてから、いちばん上の段の数が収まるまで。 */
export function getNumberPyramidFillDurationMs(baseSize: number): number {
  return (baseSize - 2) * FILL_ROW_INTERVAL_MS + FILL_RISE_MS;
}

export type NumberPyramidFilledCell = { cellIndex: number; row: number };

export type NumberPyramidReddenedCell = NumberPyramidFilledCell & {
  calmColors: { color: string; backgroundColor: string };
};

/**
 * 足し算で埋まる数を、下に近い段から順に現す。答えと合うかでは動きを変えない。
 * 合わない所は、数が現れる前に赤くならないよう、その段に届くまで元の色のまま見せる。
 */
export function animateNumberPyramidSumFill(
  board: HTMLElement,
  filledCells: readonly NumberPyramidFilledCell[],
  reddenedCells: readonly NumberPyramidReddenedCell[],
): Animation[] {
  if (prefersReducedMotion() || filledCells.length === 0) {
    return [];
  }
  function findCell(cellIndex: number): HTMLElement | null {
    return board.querySelector<HTMLElement>(
      `[data-pyramid-cell="${cellIndex}"]`,
    );
  }
  const rises = filledCells.map(({ cellIndex, row }) =>
    findCell(cellIndex)
      ?.querySelector<HTMLElement>("[data-pyramid-number]")
      ?.animate?.(riseKeyframes, {
        duration: FILL_RISE_MS,
        delay: (row - 1) * FILL_ROW_INTERVAL_MS,
        easing: MOTION_EASING.enter,
        fill: "backwards",
      }),
  );
  const holds = reddenedCells.map(({ cellIndex, row, calmColors }) =>
    findCell(cellIndex)?.animate?.([calmColors, calmColors], {
      duration: row * FILL_ROW_INTERVAL_MS + FILL_RISE_MS / 2,
    }),
  );
  return [...rises, ...holds].filter((animation) => animation !== undefined);
}
