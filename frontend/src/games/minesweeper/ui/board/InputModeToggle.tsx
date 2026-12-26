import type { ReactNode } from "react";

import { PlayToolButton } from "@/components/PlayToolButton";
import type { MinesweeperInputMode } from "@/games/minesweeper/input-mode";
import { FlagMark } from "@/games/minesweeper/ui/board/FlagMark";

type InputModeToggleProps = {
  mode: MinesweeperInputMode;
  flagCount: number;
  mineCount: number;
  onChange: (mode: MinesweeperInputMode) => void;
  renderOverlay?: (mode: MinesweeperInputMode) => ReactNode;
};

export function InputModeToggle({
  mode,
  flagCount,
  mineCount,
  onChange,
  renderOverlay,
}: InputModeToggleProps) {
  const isFlagMode = mode === "flag";
  return (
    <div className="@container grid w-full grid-cols-2">
      <PlayToolButton
        active={!isFlagMode}
        overlay={renderOverlay?.("reveal")}
        onClick={() => onChange("reveal")}
      >
        開く
      </PlayToolButton>
      <PlayToolButton
        active={isFlagMode}
        overlay={renderOverlay?.("flag")}
        onClick={() => onChange("flag")}
      >
        <span className="flex items-center gap-3.5 whitespace-nowrap @max-[16.5rem]:gap-2 @max-[16.5rem]:text-[0.875rem]">
          <span className="flex items-center">
            <FlagMark
              place="modeToggle"
              tone={isFlagMode ? "inherit" : "own"}
            />
            {`旗 ${flagCount}`}
          </span>
          <span>{`地雷 ${mineCount}`}</span>
        </span>
      </PlayToolButton>
    </div>
  );
}
