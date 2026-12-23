import type { CSSProperties, ReactNode } from "react";

import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";

export type ClueStyle = { fill: string; halo?: string };

export type TrialPieceProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
  /** 隣と違う見た目を選ぶ番号（0〜5）。 */
  kind: number;
};

/** 世界を選ぶための試作の見た目。盤面の座標は1マス100の SVG。 */
export type TrialWorld = {
  label: string;
  page: CSSProperties;
  rim: CSSProperties;
  finishRim: CSSProperties;
  draft: { line: string; edge: string; wash: string };
  clue: { ground: ClueStyle; piece: ClueStyle; violated: ClueStyle };
  Defs: () => ReactNode;
  Ground: (props: { board: ShikakuBoard }) => ReactNode;
  Piece: (props: TrialPieceProps) => ReactNode;
  Violated: (props: Omit<TrialPieceProps, "kind">) => ReactNode;
  Finish?: (props: { board: ShikakuBoard }) => ReactNode;
  enter: (element: HTMLElement, rectangle: ShikakuRectangle) => void;
};

export function getBox(
  { top, left, height, width }: ShikakuRectangle,
  inset = 0,
) {
  return {
    x: left * 100 + inset,
    y: top * 100 + inset,
    width: width * 100 - inset * 2,
    height: height * 100 - inset * 2,
  };
}

export function listCells({ top, left, height, width }: ShikakuRectangle) {
  return Array.from({ length: height * width }, (_, index) => ({
    row: top + Math.floor(index / width),
    column: left + (index % width),
  }));
}

export function hasClue(
  { columns, clues }: ShikakuBoard,
  { row, column }: { row: number; column: number },
): boolean {
  return (clues[row * columns + column] ?? null) !== null;
}

export function sweepIn(
  element: Element | null,
  { height, width }: ShikakuRectangle,
  duration = 260,
): void {
  element?.animate?.(
    [
      {
        clipPath: width >= height ? "inset(0 100% 0 0)" : "inset(0 0 100% 0)",
      },
      { clipPath: "inset(0 0 0 0)" },
    ],
    { duration, easing: "cubic-bezier(.3,.7,.3,1)" },
  );
}

export function getGridPath(
  { rows, columns }: Pick<ShikakuBoard, "rows" | "columns">,
  step: number,
): string {
  const width = columns * 100;
  const height = rows * 100;
  const lines = (length: number) =>
    Array.from({ length: length / step + 1 }, (_, index) => index * step);
  return [
    ...lines(width).map((x) => `M${x} 0V${height}`),
    ...lines(height).map((y) => `M0 ${y}H${width}`),
  ].join("");
}

/** 四角の中の、マスとマスの境目。 */
export function getInnerGridPath({
  top,
  left,
  height,
  width,
}: ShikakuRectangle): string {
  return [
    ...Array.from(
      { length: width - 1 },
      (_, index) => `M${(left + index + 1) * 100} ${top * 100}v${height * 100}`,
    ),
    ...Array.from(
      { length: height - 1 },
      (_, index) => `M${left * 100} ${(top + index + 1) * 100}h${width * 100}`,
    ),
  ].join("");
}
