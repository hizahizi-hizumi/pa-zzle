import { TutorialCue } from "@/components/TutorialCue";
import type { MinesweeperInputMode } from "@/games/minesweeper/input-mode";
import { InputModeToggle } from "@/games/minesweeper/ui/board/InputModeToggle";

export type MinesweeperTutorialToggleCue = {
  /** 押すと次へ進む側。 */
  mode: MinesweeperInputMode;
  recallId: number | null;
};

type MinesweeperTutorialModeToggleProps = {
  mineCount: number;
  flagCount: number;
  mode: MinesweeperInputMode;
  cue: MinesweeperTutorialToggleCue | null;
  onModeChange: (mode: MinesweeperInputMode) => void;
};

export function MinesweeperTutorialModeToggle({
  mineCount,
  flagCount,
  mode,
  cue,
  onModeChange,
}: MinesweeperTutorialModeToggleProps) {
  return (
    <InputModeToggle
      mode={mode}
      flagCount={flagCount}
      mineCount={mineCount}
      onChange={onModeChange}
      renderOverlay={(buttonMode) =>
        cue?.mode === buttonMode ? (
          <span
            aria-hidden="true"
            data-toggle-cue="hint"
            className="pointer-events-none absolute inset-0"
          >
            <TutorialCue
              kind="pointer"
              placement="center"
              recallId={cue.recallId}
            />
          </span>
        ) : null
      }
    />
  );
}
