import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { MinesweeperInputMode } from "@/games/minesweeper/input-mode";
import { InputModeToggle } from "@/games/minesweeper/ui/board/InputModeToggle";
import { minesweeperGroundDesign } from "@/games/minesweeper/ui/minesweeper-ground-design";

type ModeToggleProps = {
  mode: MinesweeperInputMode;
  flagCount: number;
  mineCount: number;
  hinted: boolean;
  onChange: (mode: MinesweeperInputMode) => void;
};

export function ModeToggle({
  mode,
  flagCount,
  mineCount,
  hinted,
  onChange,
}: ModeToggleProps) {
  return (
    <div
      {...getPlaySceneAttributes(minesweeperGroundDesign)}
      className="w-[min(100cqw,20rem)]"
    >
      <InputModeToggle
        mode={mode}
        flagCount={flagCount}
        mineCount={mineCount}
        onChange={onChange}
        renderOverlay={(buttonMode) =>
          hinted && buttonMode === "flag" ? (
            <HowToPlayPressHint
              frame="outside"
              outline="slightly-rounded"
              pointer="inside-corner"
            />
          ) : null
        }
      />
    </div>
  );
}
