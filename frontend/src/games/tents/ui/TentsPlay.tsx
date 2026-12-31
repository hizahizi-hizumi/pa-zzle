import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { getFittedBoardStyle } from "@/games/fitted-board-style";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import type {
  TentsOperation,
  TentsResult,
} from "@/games/tents/play/use-tents-play";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import type { TentsBoardView } from "@/games/tents/session/session";
import { getTentsBoardLayout } from "@/games/tents/ui/board/board-geometry";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";
import { TentsResultScreen } from "@/games/tents/ui/result/TentsResultScreen";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";
import { tentsGameIdentity } from "@/games/tents/ui/tents-game-identity";
import {
  playTreeRustleSound,
  useTentsSoundEffects,
} from "@/games/tents/ui/use-tents-sound-effects";
import { cn } from "@/lib/utils";

type TentsPlayProps = GamePlayScreenProps<TentsDifficulty, TentsResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: TentsBoardView;
    operation: TentsOperation | null;
    removedTentCount: number;
    onCycleCell: (cellIndex: number, direction: TentsCycleDirection) => void;
    onPlaceCell: (cellIndex: number, placement: TentsPlacement) => void;
    onSweepGrass: (sweptCellIndices: readonly number[]) => void;
    onSweepEnd: () => void;
    onSweepCancel: () => void;
  };

export function TentsPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  operation,
  removedTentCount,
  canUndo,
  onCycleCell,
  onPlaceCell,
  onSweepGrass,
  onSweepEnd,
  onSweepCancel,
  onUndo,
  canRestart,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: TentsPlayProps) {
  const cleared = progress !== "playing";
  useTentsSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={tentsGameIdentity}
      metrics={[
        {
          type: "count",
          label: TENTS_REMOVED_TENT_LABEL,
          count: removedTentCount,
        },
        { type: "elapsed-time", elapsedMs },
      ]}
      canRestart={canRestart}
      onRestart={onRestart}
      onReplay={onReplay}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={onOpenGameHome}
      onBackToAppHome={onBackToAppHome}
      onOpenHowToPlay={onOpenHowToPlay}
      onOpenDiagnostics={onOpenDiagnostics}
      renderSettingsDialog={renderSettingsDialog}
      renderResultScreen={(clearedResult) => (
        <TentsResultScreen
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
      <BoardClearAnimation
        active={progress === "clearing"}
        onComplete={onClearAnimationComplete}
      >
        <main className="flex min-h-0 flex-1 items-center justify-center px-3 [container-type:size]">
          <div
            style={getFittedBoardStyle(getTentsBoardLayout(board.size), {
              maxWidth: "42rem",
              blockSpace: "1.5rem",
            })}
          >
            <TentsBoard
              board={board}
              operation={operation}
              completed={cleared}
              interactionDisabled={cleared}
              onCycleCell={onCycleCell}
              onPressTree={playTreeRustleSound}
              onPlaceCell={onPlaceCell}
              onSweepGrass={onSweepGrass}
              onSweepEnd={onSweepEnd}
              onSweepCancel={onSweepCancel}
            />
          </div>
        </main>
        <footer
          data-clear="vanish"
          inert={cleared}
          className={cn(
            "flex shrink-0 justify-center pt-5.5 pb-play-controls",
            cleared && "opacity-0",
          )}
        >
          <UndoButton
            // 消える途中で、押せないときの見た目へ替えない。
            disabled={!canUndo && !cleared}
            onUndo={onUndo}
          />
        </footer>
      </BoardClearAnimation>
    </GamePlayFrame>
  );
}
