import { RotateCw } from "lucide-react";
import type { ReactNode } from "react";

import { useHeldTouchTap } from "@/components/held-touch-tap";
import { PlayToolButton } from "@/components/PlayToolButton";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import { PIPE_PUZZLE_INPUT_MODE_LABELS } from "@/games/pipe-puzzle/ui/input-labels";
import { LockIcon } from "@/games/pipe-puzzle/ui/PipePuzzleInputModeToggle/LockIcon";

type PipePuzzleInputModeToggleProps = {
  inputMode: PipePuzzleInputMode;
  disabled: boolean;
  onChange: (inputMode: PipePuzzleInputMode) => void;
  renderOverlay?: (inputMode: PipePuzzleInputMode) => ReactNode;
};

const options: readonly { mode: PipePuzzleInputMode; icon: ReactNode }[] = [
  { mode: "turn", icon: <RotateCw aria-hidden="true" className="size-5" /> },
  { mode: "lock", icon: <LockIcon /> },
];

function leaveToWrapper() {}

export function PipePuzzleInputModeToggle({
  inputMode,
  disabled,
  onChange,
  renderOverlay,
}: PipePuzzleInputModeToggleProps) {
  const { getTapHandlers } = useHeldTouchTap();

  return (
    <div role="group" aria-label="押したときにすること" className="flex w-full">
      {options.map(({ mode, icon }) => (
        // 見える面より上下に広げた範囲で離した指と、離す前に次の指が盤へ触れた押し方の両方を受けるため、押せる範囲と同じ大きさの囲みで受ける。
        <div
          key={mode}
          className="-my-2.5 min-w-0 flex-1 py-2.5 focus-within:z-10"
          {...(disabled ? {} : getTapHandlers(() => onChange(mode)))}
        >
          <PlayToolButton
            active={mode === inputMode}
            disabled={disabled}
            overlay={renderOverlay?.(mode)}
            onClick={leaveToWrapper}
          >
            {icon}
            {PIPE_PUZZLE_INPUT_MODE_LABELS[mode]}
          </PlayToolButton>
        </div>
      ))}
    </div>
  );
}
