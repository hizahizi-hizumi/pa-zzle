import type { ReactNode } from "react";

import { PlayToolButton } from "@/components/PlayToolButton";
import type { FleetPuzzlePlacedMark } from "@/games/fleet-puzzle/puzzle/board";
import { FleetPuzzleMarkIcon } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle/FleetPuzzleMarkIcon";
import { useHeldTouchTap } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle/use-held-touch-tap";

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

function leaveToWrapper() {}

export function FleetPuzzleMarkToggle({
  selectedMark,
  disabled,
  onSelect,
  cue = null,
}: FleetPuzzleMarkToggleProps) {
  const { getTapHandlers } = useHeldTouchTap();

  return (
    <div role="group" aria-label="置く物" className="flex w-full">
      {options.map(({ mark, label }) => (
        // 見える面より上下に広げた範囲で離した指と、離す前に次の指がほかへ触れた押し方の両方を受けるため、押せる範囲と同じ大きさの囲みで受ける。
        <div
          key={mark}
          className="-my-2.5 min-w-0 flex-1 py-2.5 focus-within:z-10"
          {...(disabled ? {} : getTapHandlers(() => onSelect(mark)))}
        >
          <PlayToolButton
            active={mark === selectedMark}
            disabled={disabled}
            overlay={cue?.mark === mark && cue.overlay}
            onClick={leaveToWrapper}
          >
            <span className="grid grid-cols-[2.125rem_2.125rem] place-items-center">
              <FleetPuzzleMarkIcon mark={mark} />
              {label}
            </span>
          </PlayToolButton>
        </div>
      ))}
    </div>
  );
}
