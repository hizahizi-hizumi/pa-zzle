import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import type {
  LightsOffOperation,
  LightsOffResult,
} from "@/games/lights-off/play/use-lights-off-play";
import type {
  LightsOffBoard as LightsOffBoardShape,
  LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { LightsOffClearAnimation } from "@/games/lights-off/ui/board/clear/LightsOffClearAnimation";
import { LightsOffBoard } from "@/games/lights-off/ui/board/LightsOffBoard";
import { lightsOffGameIdentity } from "@/games/lights-off/ui/lights-off-game-identity";
import { LightsOffResultScreen } from "@/games/lights-off/ui/result/LightsOffResultScreen";
import { useLightsOffSoundEffects } from "@/games/lights-off/ui/use-lights-off-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";

type LightsOffPlayProps = GamePlayScreenProps<
  LightsOffDifficulty,
  LightsOffResult
> &
  RestartableGamePlayScreenProps & {
    board: LightsOffBoardShape;
    lights: LightsOffCellFlags;
    operation: LightsOffOperation | null;
    onPressCell: (cellIndex: number) => void;
  };

export function LightsOffPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  lights,
  operation,
  onPressCell,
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
}: LightsOffPlayProps) {
  useLightsOffSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={lightsOffGameIdentity}
      metrics={[{ type: "elapsed-time", elapsedMs }]}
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
        <LightsOffResultScreen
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
      <main className="min-h-0 flex-1 px-3.5 pb-5.25 sm:px-6">
        <div className="flex size-full items-center justify-center [container-type:size]">
          <div className="aspect-square w-[min(100cqw,100cqh,40rem)]">
            <LightsOffClearAnimation
              active={progress === "clearing"}
              size={board.size}
              lastPressedCellIndex={operation?.cellIndex ?? null}
              onComplete={onClearAnimationComplete}
            >
              <LightsOffBoard
                board={board}
                lights={lights}
                interactionDisabled={progress !== "playing"}
                operation={operation}
                onPressCell={onPressCell}
              />
            </LightsOffClearAnimation>
          </div>
        </div>
      </main>
    </GamePlayFrame>
  );
}
