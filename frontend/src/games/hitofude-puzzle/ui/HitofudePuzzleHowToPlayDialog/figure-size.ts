import type { CSSProperties } from "react";

import { getHitofudePuzzleCellPosition } from "@/games/hitofude-puzzle/puzzle/board";

// Tailwind が動的に組み立てたクラス名を拾えないため、値をリテラルで書く。
export const hitofudePuzzleFigureCellClassNames = {
  example:
    "[--hitofude-figure-cell:min(calc((100vw-32px)/8),calc((100svh-100px)/8),72px)] lg:[--hitofude-figure-cell:min(70px,calc((100dvh-300px)/8*1.25))]",
  flowFrame:
    "[--hitofude-figure-cell:min(calc((100vw-32px)/8),calc((100svh-100px)/8),72px,calc((100cqw-116px)/6))] lg:[--hitofude-figure-cell:min(70px,calc((100dvh-300px)/8*1.25),calc((100cqw-116px)/6))]",
} as const;

export const hitofudePuzzleGoalCellMaxClassName =
  "lg:[--hitofude-goal-cell-max:56px]";

export function getHitofudePuzzleFigureCellBoxStyle(
  size: number,
  cell: number,
): CSSProperties {
  const { row, column } = getHitofudePuzzleCellPosition(size, cell);
  return {
    left: `calc(var(--hitofude-figure-cell) * ${column})`,
    top: `calc(var(--hitofude-figure-cell) * ${row})`,
    width: "var(--hitofude-figure-cell)",
    height: "var(--hitofude-figure-cell)",
  };
}

export function getHitofudePuzzleFigureSide(size: number): string {
  return `calc(var(--hitofude-figure-cell) * ${size})`;
}
