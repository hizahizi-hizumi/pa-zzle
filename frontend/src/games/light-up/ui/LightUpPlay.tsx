import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { getFittedBoardStyle } from "@/games/fitted-board-style";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import type {
  LightUpOperation,
  LightUpResult,
} from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpInputMode } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import { LightUpClearAnimation } from "@/games/light-up/ui/board/clear/LightUpClearAnimation";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";
import { LightUpMarkInputToggle } from "@/games/light-up/ui/LightUpMarkInputToggle";
import { lightUpGameIdentity } from "@/games/light-up/ui/light-up-game-identity";
import { LightUpResultScreen } from "@/games/light-up/ui/result/LightUpResultScreen";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";
import { useLightUpSoundEffects } from "@/games/light-up/ui/use-light-up-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { PressButton } from "@/games/press-button";

type LightUpPlayProps = GamePlayScreenProps<LightUpDifficulty, LightUpResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    size: number;
    cells: readonly LightUpCellView[];
    removedBulbCount: number;
    operation: LightUpOperation | null;
    inputMode: LightUpInputMode;
    onToggleMarkInput: () => void;
    onPressCell: (cellIndex: number, button: PressButton) => void;
    onPlaceCell: (cellIndex: number, placement: LightUpPlacement) => void;
  };

const BOARD_LIMITS = {
  maxWidth: "42rem",
  // 盤と同じ箱に入れる操作の並びの高さと、盤の上下の余白。
  blockSpace: "(1rem + 1.375rem + 3rem + var(--spacing-play-controls))",
} as const;
const boardStyle = getFittedBoardStyle({ width: 1, height: 1 }, BOARD_LIMITS);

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
  inputMode,
  canUndo,
  onToggleMarkInput,
  onPressCell,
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
  const clearStepCount = listLightUpClearSteps(size, cells).stepCount;
  useLightUpSoundEffects(operation, progress, clearStepCount);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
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
      {/* 操作の左右の端を盤にそろえるため、どちらも盤の幅を測れる1つの箱に入れる。 */}
      <div className="flex min-h-0 flex-1 flex-col items-center px-3 [container-type:size]">
        <main className="flex min-h-0 flex-1 items-center py-2">
          <div style={boardStyle}>
            <LightUpClearAnimation
              active={progress === "clearing"}
              onComplete={onClearAnimationComplete}
            >
              <LightUpBoard
                size={size}
                cells={cells}
                operation={operation}
                completed={progress !== "playing"}
                interactionDisabled={progress !== "playing"}
                onPressCell={onPressCell}
                onPlaceCell={onPlaceCell}
              />
            </LightUpClearAnimation>
          </div>
        </main>
        <footer
          className="mt-5.5 mb-play-controls flex h-12 shrink-0 items-center justify-between"
          style={{ width: boardStyle.width }}
        >
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
          <LightUpMarkInputToggle
            inputMode={inputMode}
            disabled={progress !== "playing"}
            onToggle={onToggleMarkInput}
          />
        </footer>
      </div>
    </GamePlayFrame>
  );
}
