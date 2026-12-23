import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import type { TentsResult } from "@/games/tents/play/use-tents-play";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import type { TentsBoardView } from "@/games/tents/session/session";
import { TentsClearAnimation } from "@/games/tents/ui/board/clear/TentsClearAnimation";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";
import { TentsResultScreen } from "@/games/tents/ui/result/TentsResultScreen";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";
import { TentsGround } from "@/games/tents/ui/TentsGround";

type TentsPlayProps = GamePlayScreenProps<TentsDifficulty, TentsResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: TentsBoardView;
    removedTentCount: number;
    onCycleCell: (cellIndex: number, direction: TentsCycleDirection) => void;
    onPlaceCell: (cellIndex: number, placement: TentsPlacement) => void;
  };

export function TentsPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  removedTentCount,
  canUndo,
  onCycleCell,
  onPlaceCell,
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
  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={TENTS_DISPLAY_NAME}
      background={<TentsGround />}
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
      <main className="flex min-h-0 flex-1 items-center justify-center px-3 py-2 [container-type:size]">
        <div className="aspect-square w-[min(100cqw,100cqh,42rem)]">
          <TentsClearAnimation
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
          >
            <TentsBoard
              board={board}
              completed={progress !== "playing"}
              interactionDisabled={progress !== "playing"}
              onCycleCell={onCycleCell}
              onPlaceCell={onPlaceCell}
            />
          </TentsClearAnimation>
        </div>
      </main>
      <footer className="grid h-28 shrink-0 items-end px-4 pb-2">
        <div className="flex h-14 items-center justify-center">
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </div>
      </footer>
    </GamePlayFrame>
  );
}
