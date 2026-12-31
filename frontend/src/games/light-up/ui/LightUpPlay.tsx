import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import type {
  LightUpOperation,
  LightUpResult,
} from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";
import { lightUpGameIdentity } from "@/games/light-up/ui/light-up-game-identity";
import { LightUpResultScreen } from "@/games/light-up/ui/result/LightUpResultScreen";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";
import { useLightUpSoundEffects } from "@/games/light-up/ui/use-light-up-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

type LightUpPlayProps = GamePlayScreenProps<LightUpDifficulty, LightUpResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    size: number;
    cells: readonly LightUpCellView[];
    removedBulbCount: number;
    operation: LightUpOperation | null;
    onCycleCell: (cellIndex: number, direction: LightUpCycleDirection) => void;
    onPlaceCell: (cellIndex: number, placement: LightUpPlacement) => void;
  };

export function LightUpPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  size,
  cells,
  removedBulbCount,
  operation,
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
}: LightUpPlayProps) {
  const cleared = progress !== "playing";
  useLightUpSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={lightUpGameIdentity}
      metrics={[
        {
          type: "count",
          label: LIGHT_UP_REMOVED_BULB_LABEL,
          count: removedBulbCount,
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
        <LightUpResultScreen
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
        <main className="flex min-h-0 flex-1 items-center justify-center px-3 py-2 [container-type:size]">
          <div className="aspect-square w-[min(100cqw,100cqh,42rem)]">
            <LightUpBoard
              size={size}
              cells={cells}
              completed={cleared}
              interactionDisabled={cleared}
              onCycleCell={onCycleCell}
              onPlaceCell={onPlaceCell}
            />
          </div>
        </main>
        <footer
          data-clear="vanish"
          inert={cleared}
          className={cn(
            "flex shrink-0 justify-center px-4 pt-5.5 pb-play-controls",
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
