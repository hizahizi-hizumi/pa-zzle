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
    <div className="grid w-full grid-cols-2">
      <PlayToolButton
        active={!isFlagMode}
        overlay={renderOverlay?.("reveal")}
        onClick={() => onChange("reveal")}
      >
        <span className="text-[1rem]">開く</span>
      </PlayToolButton>
      <PlayToolButton
        active={isFlagMode}
        overlay={renderOverlay?.("flag")}
        onClick={() => onChange("flag")}
      >
        <span className="flex items-center whitespace-nowrap">
          <FlagMark place="modeToggle" tone={isFlagMode ? "inherit" : "own"} />
          <span className="font-bold text-[1rem]">{`旗 ${flagCount}`}</span>
          <span className="ml-3.5 font-medium text-[0.8125rem]">
            {`地雷 ${mineCount}`}
          </span>
        </span>
      </PlayToolButton>
    </div>
  );
}
