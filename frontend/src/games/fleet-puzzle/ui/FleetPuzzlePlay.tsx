import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/ship-decision";
import type { FleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import {
  type FleetPuzzleBoard as FleetPuzzleBoardState,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
  type FleetPuzzlePlacedMark,
  fillFleetPuzzleBlanks,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import type { FleetPuzzleStroke } from "@/games/fleet-puzzle/puzzle/transitions";
import { getClearStepCount } from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { FleetPuzzleClearAnimation } from "@/games/fleet-puzzle/ui/board/clear/FleetPuzzleClearAnimation";
import { FleetPuzzleBoard } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard";
import { createFleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";
import { FleetPuzzleFleetList } from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList";
import { FleetPuzzleGround } from "@/games/fleet-puzzle/ui/FleetPuzzleGround";
import { FleetPuzzleMarkToggle } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle";
import { FleetPuzzleResultScreen } from "@/games/fleet-puzzle/ui/result/FleetPuzzleResultScreen";
import { FLEET_PUZZLE_RETRACTED_SHIP_LABEL } from "@/games/fleet-puzzle/ui/score-vocabulary";
import { useFleetPuzzleSoundEffects } from "@/games/fleet-puzzle/ui/use-fleet-puzzle-sound-effects";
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
    committedMarks: FleetPuzzleMarks;
    selectedMark: FleetPuzzlePlacedMark;
    operation: FleetPuzzleOperation | null;
    shipDecision: FleetPuzzleShipDecision | null;
    retractedShipCount: number;
    boardRevision: string;
    onSelectMark: (mark: FleetPuzzlePlacedMark) => void;
    onTraceStroke: (stroke: FleetPuzzleStroke) => void;
    onEndStroke: () => void;
    onCancelStroke: () => void;
    onPressLine: (line: FleetPuzzleLine) => void;
  };

export function FleetPuzzlePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  marks,
  committedMarks,
  selectedMark,
  operation,
  shipDecision,
  retractedShipCount,
  canUndo,
  boardRevision,
  onSelectMark,
  onTraceStroke,
  onEndStroke,
  onCancelStroke,
  onPressLine,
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
  const view = completed
    ? createFleetPuzzleBoardView(board, fillFleetPuzzleBlanks(marks))
    : createFleetPuzzleBoardView(board, marks, committedMarks);
  const completion = completed
    ? createFleetPuzzleCompletion({ size: board.size, marks, operation })
    : null;
  const clearStepCount = getClearStepCount(board.fleet.length);
  useFleetPuzzleSoundEffects(operation, shipDecision, progress, clearStepCount);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={FLEET_PUZZLE_DISPLAY_NAME}
      background={<FleetPuzzleGround />}
      metrics={[
        {
          type: "count",
          label: FLEET_PUZZLE_RETRACTED_SHIP_LABEL,
          count: retractedShipCount,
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
            stepCount={clearStepCount}
            onComplete={onClearAnimationComplete}
          >
            <FleetPuzzleBoard
              view={view}
              operation={operation}
              shipDecision={shipDecision}
              completion={completion}
              selectedMark={selectedMark}
              boardRevision={boardRevision}
              interactionDisabled={completed}
              onTraceStroke={onTraceStroke}
              onEndStroke={onEndStroke}
              onCancelStroke={onCancelStroke}
              onPressClue={onPressLine}
            />
          </FleetPuzzleClearAnimation>
        </div>
      </main>
      <footer className="flex h-34 shrink-0 flex-col items-center justify-between px-4 pb-2">
        <FleetPuzzleFleetList fleet={view.fleet} shipDecision={shipDecision} />
        <div className="grid h-14 w-full grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div className="flex justify-end">
            <FleetPuzzleMarkToggle
              selectedMark={selectedMark}
              disabled={completed}
              onSelect={onSelectMark}
            />
          </div>
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </div>
      </footer>
    </GamePlayFrame>
  );
}
