import type { CSSProperties, ReactNode } from "react";

import { getBottleRowGap } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/bottle-size";
import { cn } from "@/lib/utils";

type BottleSize = "example" | "flowFrame" | "goal";

const exampleBottleWidth =
  "[--water-sort-example-bottle:--spacing(11)] [--water-sort-figure-gap-ratio:0.24] lg:[--water-sort-example-bottle:--spacing(18)] lg:[--water-sort-figure-gap-ratio:0.16]";

const figureBottleWidths = {
  example: "[--water-sort-figure-bottle:var(--water-sort-example-bottle)]",
  flowFrame:
    "[--water-sort-figure-bottle:min(var(--water-sort-example-bottle),calc((100cqw-7.25rem)/(9+6*var(--water-sort-figure-gap-ratio))))]",
  goal: "",
} as const satisfies Record<BottleSize, string>;

type BottleSizeScopeProps = {
  size: BottleSize;
  rowBottleCount?: number;
  children: ReactNode;
};

export function BottleSizeScope({
  size,
  rowBottleCount,
  children,
}: BottleSizeScopeProps) {
  return (
    <div
      className={cn("contents", exampleBottleWidth, figureBottleWidths[size])}
      style={
        rowBottleCount === undefined
          ? undefined
          : ({
              "--how-to-play-unit": "var(--water-sort-figure-bottle)",
              "--how-to-play-unit-gap": getBottleRowGap(rowBottleCount),
            } as CSSProperties)
      }
    >
      {children}
    </div>
  );
}
