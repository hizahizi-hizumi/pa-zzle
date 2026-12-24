import type { ReactNode } from "react";

import type { FleetPuzzlePlacedMark } from "@/games/fleet-puzzle/puzzle/board";
import { FleetPuzzleMarkIcon } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle/FleetPuzzleMarkIcon";
import { useHeldTouchTap } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle/use-held-touch-tap";
import { cn } from "@/lib/utils";

type FleetPuzzleMarkToggleProps = {
  selectedMark: FleetPuzzlePlacedMark;
  disabled: boolean;
  onSelect: (mark: FleetPuzzlePlacedMark) => void;
  cue?: { mark: FleetPuzzlePlacedMark; overlay: ReactNode } | null;
};

const options = [
  { mark: "ship", label: "船" },
  { mark: "water", label: "海" },
] as const satisfies readonly { mark: FleetPuzzlePlacedMark; label: string }[];

export function FleetPuzzleMarkToggle({
  selectedMark,
  disabled,
  onSelect,
  cue = null,
}: FleetPuzzleMarkToggleProps) {
  const { getTapHandlers } = useHeldTouchTap();

  return (
    <div
      role="group"
      aria-label="置く物"
      className="flex shrink-0 rounded-md bg-foreground/8 p-1"
    >
      {options.map(({ mark, label }) => {
        const selected = mark === selectedMark;
        return (
          <button
            key={mark}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            className={cn(
              "relative inline-flex h-11 min-w-15 items-center justify-center gap-1.5 rounded-sm px-2 font-medium text-supporting outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
              selected
                ? "bg-background shadow-raised"
                : "text-foreground/70 hover:text-foreground",
            )}
            {...getTapHandlers(() => onSelect(mark))}
          >
            <FleetPuzzleMarkIcon mark={mark} />
            {label}
            {cue?.mark === mark && cue.overlay}
          </button>
        );
      })}
    </div>
  );
}
