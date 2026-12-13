import { lineViolationBarPlacementClassNames } from "@/games/takuzu/ui/board/violation-mark-style";
import { cn } from "@/lib/utils";

export type RowDifferenceBarPlacement = "below-cell" | "legend";

type RowDifferenceBarProps = {
  placement: RowDifferenceBarPlacement;
};

const placementClassNames = {
  "below-cell": cn(
    "pointer-events-none absolute",
    lineViolationBarPlacementClassNames.column.end,
  ),
  legend: "h-0.5 w-5 shrink-0",
} as const satisfies Record<RowDifferenceBarPlacement, string>;

export function RowDifferenceBar({ placement }: RowDifferenceBarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "rounded-full bg-foreground",
        placementClassNames[placement],
      )}
    />
  );
}
