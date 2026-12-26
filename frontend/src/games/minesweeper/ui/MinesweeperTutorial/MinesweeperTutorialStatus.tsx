import { playGroundTextClassName } from "@/components/play-ground-text";
import { TutorialCue } from "@/components/TutorialCue";
import { InputModeToggle } from "@/games/minesweeper/ui/board/InputModeToggle";
import type { MinesweeperInputMode } from "@/games/minesweeper/ui/board/MinesweeperBoard";
import { StatusMetric } from "@/games/minesweeper/ui/MinesweeperTutorial/MinesweeperTutorialStatus/StatusMetric";
import { cn } from "@/lib/utils";

export type MinesweeperTutorialToggleCue = {
  recallId: number | null;
  pointed: boolean;
};

type MinesweeperTutorialStatusProps = {
  mineCount: number;
  flagCount: number;
  mode: MinesweeperInputMode;
  toggleCue: MinesweeperTutorialToggleCue | null;
  onModeChange: (mode: MinesweeperInputMode) => void;
};

export function MinesweeperTutorialStatus({
  mineCount,
  flagCount,
  mode,
  toggleCue,
  onModeChange,
}: MinesweeperTutorialStatusProps) {
  return (
    <div className="flex h-11 items-center justify-between">
      <div
        className={cn(
          "flex items-center gap-2 text-muted-foreground text-play-meta",
          playGroundTextClassName,
        )}
      >
        <StatusMetric label="地雷" value={mineCount} />
        <span aria-hidden="true" className="opacity-60">
          ·
        </span>
        <StatusMetric label="旗" value={flagCount} />
      </div>
      {}
      <span className="relative flex rounded-md">
        <InputModeToggle mode={mode} onChange={onModeChange} />
        {toggleCue !== null && (
          <span
            aria-hidden="true"
            data-toggle-cue="hint"
            className="pointer-events-none absolute inset-0 rounded-md"
          >
            {toggleCue.pointed ? (
              // 下の縁を指すと盤面の右上のマスに指がかかるので、ボタンの中を指す。
              <TutorialCue
                kind="pointer"
                placement="center"
                recallId={toggleCue.recallId}
              />
            ) : (
              <TutorialCue kind="mark" recallId={toggleCue.recallId} />
            )}
          </span>
        )}
      </span>
    </div>
  );
}
