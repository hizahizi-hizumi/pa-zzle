import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import type { FleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import {
  type FleetPuzzleBoard as FleetPuzzleBoardState,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
  fillFleetPuzzleBlanks,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { FleetPuzzleClearAnimation } from "@/games/fleet-puzzle/ui/board/clear/FleetPuzzleClearAnimation";
import { FleetPuzzleBoard } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard";
import { FleetPuzzleFleetList } from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList";
import { FleetPuzzleGround } from "@/games/fleet-puzzle/ui/FleetPuzzleGround";
import { FleetPuzzleResultScreen } from "@/games/fleet-puzzle/ui/result/FleetPuzzleResultScreen";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

type FleetPuzzlePlayProps = GamePlayScreenProps<
  FleetPuzzleDifficulty,
  FleetPuzzleResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: FleetPuzzleBoardState;
    marks: FleetPuzzleMarks;
    onTraceStroke: (cellIndices: readonly number[]) => void;
    onEndStroke: () => void;
    onCancelStroke: () => void;
    onFillLineWater: (line: FleetPuzzleLine) => void;
  };

export function FleetPuzzlePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  marks,
  canUndo,
  onTraceStroke,
  onEndStroke,
  onCancelStroke,
  onFillLineWater,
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
}: FleetPuzzlePlayProps) {
  const completed = progress !== "playing";
  const view = createFleetPuzzleBoardView(
    board,
    completed ? fillFleetPuzzleBlanks(marks) : marks,
  );

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={FLEET_PUZZLE_DISPLAY_NAME}
      background={<FleetPuzzleGround />}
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
        <FleetPuzzleResultScreen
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
      <main className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
        <div className="aspect-square w-[min(100cqw,100cqh,44rem)]">
          <FleetPuzzleClearAnimation
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
          >
            <FleetPuzzleBoard
              view={view}
              interactionDisabled={completed}
              onTraceStroke={onTraceStroke}
              onEndStroke={onEndStroke}
              onCancelStroke={onCancelStroke}
              onPressClue={onFillLineWater}
            />
          </FleetPuzzleClearAnimation>
        </div>
      </main>
      <footer className="flex h-28 shrink-0 flex-col items-center justify-between px-4 pb-2">
        <div className="flex h-12 items-center">
          <FleetPuzzleFleetList fleet={view.fleet} />
        </div>
        <div className="flex h-14 items-center">
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </div>
      </footer>
    </GamePlayFrame>
  );
}
