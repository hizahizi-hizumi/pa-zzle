import type { ReactNode } from "react";

import { PlayInputToggle } from "@/components/PlayInputToggle";
import type { FleetPuzzlePlacedMark } from "@/games/fleet-puzzle/puzzle/board";
import { FleetPuzzleMarkIcon } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle/FleetPuzzleMarkIcon";

type FleetPuzzleMarkToggleProps = {
  selectedMark: FleetPuzzlePlacedMark;
  disabled: boolean;
  onSelect: (mark: FleetPuzzlePlacedMark) => void;
  cue?: { mark: FleetPuzzlePlacedMark; overlay: ReactNode } | null;
};

const marks = [
  { mark: "ship", label: "船" },
  { mark: "water", label: "海" },
] as const satisfies readonly { mark: FleetPuzzlePlacedMark; label: string }[];

const options = marks.map(({ mark, label }) => ({
  value: mark,
  content: (
    <span className="grid grid-cols-[2.125rem_2.125rem] place-items-center">
      <FleetPuzzleMarkIcon mark={mark} />
      {label}
    </span>
  ),
}));

export function FleetPuzzleMarkToggle({
  selectedMark,
  disabled,
  onSelect,
  cue = null,
}: FleetPuzzleMarkToggleProps) {
  return (
    <PlayInputToggle
      accessibleName="置く物"
      options={options}
      selected={selectedMark}
      disabled={disabled}
      onSelect={onSelect}
      renderOverlay={(mark) => cue?.mark === mark && cue.overlay}
    />
  );
}
