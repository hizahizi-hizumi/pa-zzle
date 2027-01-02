import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { getFittedBoardStyle } from "@/games/fitted-board-style";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { PressButton } from "@/games/press-button";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import type {
  TentsOperation,
  TentsResult,
} from "@/games/tents/play/use-tents-play";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsInputMode } from "@/games/tents/puzzle/transitions";
import type { TentsBoardView } from "@/games/tents/session/session";
import { getTentsBoardLayout } from "@/games/tents/ui/board/board-geometry";
import { TentsClearAnimation } from "@/games/tents/ui/board/clear/TentsClearAnimation";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";
import { TentsResultScreen } from "@/games/tents/ui/result/TentsResultScreen";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";
import { TentsGrassInputToggle } from "@/games/tents/ui/TentsGrassInputToggle";
import { tentsGameIdentity } from "@/games/tents/ui/tents-game-identity";
import {
  playTreeRustleSound,
  useTentsSoundEffects,
} from "@/games/tents/ui/use-tents-sound-effects";

type TentsPlayProps = GamePlayScreenProps<TentsDifficulty, TentsResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: TentsBoardView;
    operation: TentsOperation | null;
    removedTentCount: number;
    inputMode: TentsInputMode;
    onToggleGrassInput: () => void;
    onPressCell: (cellIndex: number, button: PressButton) => void;
    onPlaceCell: (cellIndex: number, placement: TentsPlacement) => void;
    onSweepGrass: (sweptCellIndices: readonly number[]) => void;
    onSweepEnd: () => void;
    onSweepCancel: () => void;
  };

/** 盤と同じ箱に入れる操作の並びの高さと、盤の上下の余白。 */
const BOARD_BLOCK_SPACE =
  "(1.5rem + 1.375rem + 3rem + var(--spacing-play-controls))";

export function TentsPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  operation,
  removedTentCount,
  inputMode,
  canUndo,
  onToggleGrassInput,
  onPressCell,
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
  const tentCount = board.cells.filter(
    ({ square }) => square === "tree",
  ).length;
  const boardLayout = getTentsBoardLayout(board.size);
  const boardStyle = getFittedBoardStyle(boardLayout, {
    maxWidth: "42rem",
    blockSpace: BOARD_BLOCK_SPACE,
  });
  const cleared = progress !== "playing";
  const stopClearSound = useTentsSoundEffects(operation, progress, tentCount);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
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
      {/* 操作の左右の端を盤のマスの並びにそろえるため、どちらも盤の幅を測れる1つの箱に入れる。 */}
      <div className="flex min-h-0 flex-1 flex-col items-center px-3 [container-type:size]">
        <main className="flex min-h-0 flex-1 items-center">
          <div style={boardStyle}>
            <TentsClearAnimation
              active={progress === "clearing"}
              cleared={cleared}
              onSkip={stopClearSound}
              onComplete={onClearAnimationComplete}
            >
              {(showsCleared) => (
                <TentsBoard
                  board={board}
                  operation={operation}
                  completed={showsCleared}
                  interactionDisabled={cleared}
                  onPressCell={onPressCell}
                  onPressTree={playTreeRustleSound}
                  onPlaceCell={onPlaceCell}
                  onSweepGrass={onSweepGrass}
                  onSweepEnd={onSweepEnd}
                  onSweepCancel={onSweepCancel}
                />
              )}
            </TentsClearAnimation>
          </div>
        </main>
        <footer
          className="mt-5.5 mb-play-controls flex h-12 shrink-0 items-center justify-between"
          style={{
            width: `calc(${boardStyle.width} * ${board.size / boardLayout.width})`,
          }}
        >
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
          <TentsGrassInputToggle
            inputMode={inputMode}
            disabled={cleared}
            onToggle={onToggleGrassInput}
          />
        </footer>
      </div>
    </GamePlayFrame>
  );
}
