import { cn } from "@/lib/utils";

export type RowDifferenceBarPlacement = "below-cell" | "legend";

type RowDifferenceBarProps = {
  placement: RowDifferenceBarPlacement;
};

const placementClassNames = {
  "below-cell": "pointer-events-none absolute inset-x-1 bottom-0 h-0.5",
  legend: "h-0.5 w-5 shrink-0",
} as const satisfies Record<RowDifferenceBarPlacement, string>;

export function RowDifferenceBar({ placement }: RowDifferenceBarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("bg-foreground", placementClassNames[placement])}
    />
  );
}
