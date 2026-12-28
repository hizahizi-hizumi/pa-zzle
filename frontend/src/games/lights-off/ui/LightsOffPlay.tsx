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
import {
  describeLightsOffMinimumPressCount,
  LIGHTS_OFF_MARKED_CELL_LABEL,
} from "@/games/lights-off/ui/score-vocabulary";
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
    presses: LightsOffCellFlags;
    markedCellCount: number;
    minimumPressCount: number;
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
  presses,
  markedCellCount,
  minimumPressCount,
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
      metrics={[
        {
          type: "count",
          label: LIGHTS_OFF_MARKED_CELL_LABEL,
          count: markedCellCount,
        },
        {
          type: "problem-fact",
          text: describeLightsOffMinimumPressCount(minimumPressCount),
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
        <div className="relative size-full [--board-size:min(100cqw,100cqh,40rem)] [container-type:size]">
          {/* 真ん中に寄せた位置が半端な px だと、動いている間だけ窓の端と印がずれて見える。 */}
          <div className="absolute top-[round(down,(100cqh-var(--board-size))/2,1px)] left-[round(down,(100cqw-var(--board-size))/2,1px)] size-(--board-size)">
            <LightsOffClearAnimation
              active={progress === "clearing"}
              onComplete={onClearAnimationComplete}
            >
              <LightsOffBoard
                board={board}
                lights={lights}
                presses={presses}
                interactionDisabled={progress !== "playing"}
                operation={operation}
                completed={progress !== "playing"}
                onPressCell={onPressCell}
              />
            </LightsOffClearAnimation>
          </div>
        </div>
      </main>
    </GamePlayFrame>
  );
}
