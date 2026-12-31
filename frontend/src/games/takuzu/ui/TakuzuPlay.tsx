import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import type { TakuzuDifficulty } from "@/games/takuzu/difficulty";
import type {
  TakuzuOperation,
  TakuzuResult,
} from "@/games/takuzu/play/use-takuzu-play";
import type { TakuzuCell } from "@/games/takuzu/puzzle/board";
import type { TakuzuCycleDirection } from "@/games/takuzu/puzzle/transitions";
import type {
  TakuzuCellView,
  TakuzuLineViolationView,
} from "@/games/takuzu/session/session";
import { getFittedBoardStyle } from "@/games/takuzu/ui/board/board-geometry";
import { animateTakuzuClear } from "@/games/takuzu/ui/board/clear-animation";
import { TakuzuBoard } from "@/games/takuzu/ui/board/TakuzuBoard";
import { TakuzuResultScreen } from "@/games/takuzu/ui/result/TakuzuResultScreen";
import { takuzuGameIdentity } from "@/games/takuzu/ui/takuzu-game-identity";
import { useTakuzuSoundEffects } from "@/games/takuzu/ui/use-takuzu-sound-effects";

type TakuzuPlayProps = GamePlayScreenProps<TakuzuDifficulty, TakuzuResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    size: number;
    cells: readonly TakuzuCellView[];
    lineViolations: readonly TakuzuLineViolationView[];
    correctionCount: number;
    undoCount: number;
    operation: TakuzuOperation | null;
    onCycleCell: (cellIndex: number, direction: TakuzuCycleDirection) => void;
    onPlaceCell: (cellIndex: number, cell: TakuzuCell) => void;
  };

export function TakuzuPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  size,
  cells,
  lineViolations,
  correctionCount,
  undoCount,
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
}: TakuzuPlayProps) {
  useTakuzuSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={takuzuGameIdentity}
      metrics={[
        { type: "count", label: "置き直し", count: correctionCount },
        { type: "elapsed-time", elapsedMs },
        { type: "count", label: PLAY_OPERATION_LABELS.undo, count: undoCount },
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
        <TakuzuResultScreen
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
        cleared={progress !== "playing"}
        onComplete={onClearAnimationComplete}
        animate={animateTakuzuClear}
      >
        <main className="flex min-h-0 flex-1 items-center justify-center px-3 [container-type:size]">
          <div className="relative" style={getFittedBoardStyle("42rem")}>
            <TakuzuBoard
              size={size}
              cells={cells}
              lineViolations={lineViolations}
              operation={operation}
              interactionDisabled={progress !== "playing"}
              onCycleCell={onCycleCell}
              onPlaceCell={onPlaceCell}
            />
          </div>
        </main>
        <footer className="flex shrink-0 justify-center pt-5.5 pb-play-controls">
          <div
            data-clear="vanish"
            inert={progress !== "playing"}
            className="group-data-cleared/clear:opacity-0"
          >
            <UndoButton
              // 解き終えてからは、消え切るまで、押せたときの見た目のまま薄くする。
              disabled={progress === "playing" && !canUndo}
              onUndo={onUndo}
            />
          </div>
        </footer>
      </BoardClearAnimation>
    </GamePlayFrame>
  );
}
