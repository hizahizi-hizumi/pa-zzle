import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import type {
  LightUpOperation,
  LightUpResult,
} from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import { LightUpClearAnimation } from "@/games/light-up/ui/board/clear/LightUpClearAnimation";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";
import { LightUpGround } from "@/games/light-up/ui/LightUpGround";
import { LightUpResultScreen } from "@/games/light-up/ui/result/LightUpResultScreen";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";
import { useLightUpSoundEffects } from "@/games/light-up/ui/use-light-up-sound-effects";
import { WorldBoardScene } from "@/games/light-up/ui/world-trials/WorldBoardScene";
import {
  getWorldFrameShadow,
  WorldGround,
} from "@/games/light-up/ui/world-trials/WorldGround";
import { WorldSwitcher } from "@/games/light-up/ui/world-trials/WorldSwitcher";
import { useLightUpWorld } from "@/games/light-up/ui/world-trials/world-selection";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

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
  const world = useLightUpWorld();
  const clearStepCount = listLightUpClearSteps(size, cells).stepCount;
  useLightUpSoundEffects(operation, progress, clearStepCount);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={LIGHT_UP_DISPLAY_NAME}
      background={
        world === "now" ? <LightUpGround /> : <WorldGround world={world} />
      }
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
      <main className="flex min-h-0 flex-1 items-center justify-center px-3 py-2 [container-type:size]">
        <div
          className="relative aspect-square w-[min(100cqw,100cqh,42rem)] data-world:[&>div]:shadow-none!"
          data-world={world === "now" ? undefined : world}
          style={
            world === "now"
              ? undefined
              : { boxShadow: getWorldFrameShadow(world) }
          }
        >
          <LightUpClearAnimation
            active={progress === "clearing"}
            stepCount={clearStepCount}
            onComplete={onClearAnimationComplete}
          >
            <LightUpBoard
              size={size}
              cells={cells}
              operation={operation}
              scene={
                world === "now" ? undefined : (
                  <WorldBoardScene
                    key={world}
                    world={world}
                    size={size}
                    cells={cells}
                    operation={operation}
                    complete={progress !== "playing"}
                  />
                )
              }
              interactionDisabled={progress !== "playing"}
              onCycleCell={onCycleCell}
              onPlaceCell={onPlaceCell}
            />
          </LightUpClearAnimation>
        </div>
      </main>
      <footer className="relative grid h-28 shrink-0 items-end px-4 pb-2">
        <div className="absolute inset-x-0 top-0 flex">
          <WorldSwitcher />
        </div>
        <div className="flex h-14 items-center justify-center">
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </div>
      </footer>
    </GamePlayFrame>
  );
}
