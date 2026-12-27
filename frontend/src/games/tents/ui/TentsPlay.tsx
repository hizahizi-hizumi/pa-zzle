import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { getFittedBoardStyle } from "@/games/fitted-board-style";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import type {
  TentsOperation,
  TentsResult,
} from "@/games/tents/play/use-tents-play";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import type { TentsBoardView } from "@/games/tents/session/session";
import { getTentsBoardLayout } from "@/games/tents/ui/board/board-geometry";
import { TentsClearAnimation } from "@/games/tents/ui/board/clear/TentsClearAnimation";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";
import { TentsResultScreen } from "@/games/tents/ui/result/TentsResultScreen";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";
import { TentsGround } from "@/games/tents/ui/TentsGround";
import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";
import { useDuskSkip } from "@/games/tents/ui/use-dusk-skip";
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
  const tentCount = board.cells.filter(
    ({ square }) => square === "tree",
  ).length;
  const cleared = progress !== "playing";
  const { duskSkipped, skipDusk } = useDuskSkip(cleared);
  const stopClearSound = useTentsSoundEffects(operation, progress, tentCount);

  function handleClearSkip() {
    stopClearSound();
    skipDusk();
  }

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={TENTS_DISPLAY_NAME}
      background={<TentsGround dusk={cleared} duskSkipped={duskSkipped} />}
      groundDesign={tentsGroundDesign}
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
      <main className="flex min-h-0 flex-1 items-center justify-center px-3 [container-type:size]">
        <div
          style={getFittedBoardStyle(getTentsBoardLayout(board.size), {
            maxWidth: "42rem",
            blockSpace: "1.5rem",
          })}
        >
          <TentsClearAnimation
            active={progress === "clearing"}
            tentCount={tentCount}
            onSkip={handleClearSkip}
            onComplete={onClearAnimationComplete}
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
          </TentsClearAnimation>
        </div>
      </main>
      <footer className="flex shrink-0 justify-center pt-5.5 pb-play-controls">
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}
