import type { CSSProperties } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { MinesweeperDifficulty } from "@/games/minesweeper/difficulty";
import type { MinesweeperInputMode } from "@/games/minesweeper/input-mode";
import type {
  MinesweeperOperation,
  MinesweeperResult,
} from "@/games/minesweeper/play/use-minesweeper-play";
import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import { InputModeToggle } from "@/games/minesweeper/ui/board/InputModeToggle";
import { INPUT_MODE_TOGGLE_AREA_HEIGHT } from "@/games/minesweeper/ui/board/input-mode-toggle-area";
import { MinesweeperBoard } from "@/games/minesweeper/ui/board/MinesweeperBoard";
import { minesweeperGameIdentity } from "@/games/minesweeper/ui/minesweeper-game-identity";
import { MinesweeperResultScreen } from "@/games/minesweeper/ui/result/MinesweeperResultScreen";
import { useMinesweeperSoundEffects } from "@/games/minesweeper/ui/use-minesweeper-sound-effects";
import type { GamePlayScreenProps } from "@/games/play";

type MinesweeperPlayProps = GamePlayScreenProps<
  MinesweeperDifficulty,
  MinesweeperResult
> & {
  rows: number;
  columns: number;
  mineCount: number;
  flagCount: number;
  mistakeCount: number;
  visibleCells: readonly MinesweeperVisibleCell[];
  operation: MinesweeperOperation | null;
  inputMode: MinesweeperInputMode;
  onChangeInputMode: (inputMode: MinesweeperInputMode) => void;
  onRevealCell: (cellIndex: number) => void;
  onToggleFlag: (cellIndex: number) => void;
  onChordCell: (cellIndex: number) => void;
};

export function MinesweeperPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  rows,
  columns,
  mineCount,
  flagCount,
  mistakeCount,
  visibleCells,
  operation,
  inputMode,
  onChangeInputMode,
  onRevealCell,
  onToggleFlag,
  onChordCell,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onClearAnimationComplete,
  onOpenDiagnostics,
  renderSettingsDialog,
}: MinesweeperPlayProps) {
  const interactionEnabled = progress === "playing";
  useMinesweeperSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={minesweeperGameIdentity}
      metrics={[
        { type: "count", label: "ミス", count: mistakeCount },
        { type: "elapsed-time", elapsedMs },
      ]}
      onReplay={onReplay}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={onOpenGameHome}
      onBackToAppHome={onBackToAppHome}
      onOpenHowToPlay={onOpenHowToPlay}
      onOpenDiagnostics={onOpenDiagnostics}
      renderSettingsDialog={renderSettingsDialog}
      renderResultScreen={(clearedResult) => (
        <MinesweeperResultScreen
          difficulty={difficulty}
          result={clearedResult}
          recordFeedback={recordFeedback}
          onReplay={onReplay}
          onStartNewProblem={onStartNewProblem}
          onOpenGameHome={onOpenGameHome}
          onOpenDiagnostics={onOpenDiagnostics}
        />
      )}
    >
      <main className="min-h-0 flex-1 px-6 pb-5.75 max-sm:-mt-5 max-sm:pb-play-controls">
        <div className="size-full [container-type:size]">
          <div
            className="flex size-full flex-col items-center justify-center gap-4.5 max-sm:gap-0"
            style={
              {
                "--minesweeper-board-width": `min(100cqw, (100cqh - ${INPUT_MODE_TOGGLE_AREA_HEIGHT}) / ${rows} * ${columns}, 32rem)`,
              } as CSSProperties
            }
          >
            <BoardClearAnimation
              active={progress === "clearing"}
              cleared={!interactionEnabled}
              onComplete={onClearAnimationComplete}
            >
              <div className="w-(--minesweeper-board-width) max-sm:my-auto">
                <MinesweeperBoard
                  rows={rows}
                  columns={columns}
                  cells={visibleCells}
                  mode={inputMode}
                  interactionDisabled={!interactionEnabled}
                  cleared={!interactionEnabled}
                  onRevealCell={onRevealCell}
                  onToggleFlag={onToggleFlag}
                  onChordCell={onChordCell}
                />
              </div>
              {/* 縦に長い盤でも数が収まる幅を、切り替えに残す。 */}
              <div
                data-clear="vanish"
                inert={!interactionEnabled}
                className="w-[max(var(--minesweeper-board-width),min(100cqw,17rem))] group-data-cleared/clear:opacity-0"
              >
                <InputModeToggle
                  mode={inputMode}
                  flagCount={flagCount}
                  mineCount={mineCount}
                  onChange={onChangeInputMode}
                />
              </div>
            </BoardClearAnimation>
          </div>
        </div>
      </main>
    </GamePlayFrame>
  );
}
