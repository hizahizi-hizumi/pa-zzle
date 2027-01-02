import { GamePlayFrame } from "@/components/GamePlayFrame";
import { RuleClearWipe } from "@/components/RuleClearWipe";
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
import { TakuzuBoard } from "@/games/takuzu/ui/board/TakuzuBoard";
import { TakuzuResultScreen } from "@/games/takuzu/ui/result/TakuzuResultScreen";
import { takuzuGameIdentity } from "@/games/takuzu/ui/takuzu-game-identity";
import { useTakuzuSoundEffects } from "@/games/takuzu/ui/use-takuzu-sound-effects";
import { cn } from "@/lib/utils";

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
  useTakuzuSoundEffects(operation, progress, size);
  const playing = progress === "playing";

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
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
      {/* 盤の下の操作も、盤を通る同じ1本の境目で消す。 */}
      <RuleClearWipe
        active={progress === "clearing"}
        cleared={!playing}
        className="flex min-h-0 flex-1 flex-col"
        onComplete={onClearAnimationComplete}
      >
        {(cleared) => (
          <>
            <main className="flex min-h-0 flex-1 items-center justify-center px-3 [container-type:size]">
              <div className="relative" style={getFittedBoardStyle("42rem")}>
                <TakuzuBoard
                  size={size}
                  cells={cells}
                  lineViolations={lineViolations}
                  operation={operation}
                  interactionDisabled={!playing}
                  onCycleCell={onCycleCell}
                  onPlaceCell={onPlaceCell}
                />
              </div>
            </main>
            <footer
              inert={!playing}
              className={cn(
                "flex shrink-0 justify-center pt-5.5 pb-play-controls",
                cleared && "invisible",
              )}
            >
              <UndoButton
                // 解き終えてからは、境目が通るまで、押せたときの見た目のまま残す。
                disabled={playing && !canUndo}
                onUndo={onUndo}
              />
            </footer>
          </>
        )}
      </RuleClearWipe>
    </GamePlayFrame>
  );
}
