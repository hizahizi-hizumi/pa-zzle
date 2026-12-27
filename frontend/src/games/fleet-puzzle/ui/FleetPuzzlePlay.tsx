import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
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
import { fleetPuzzleGroundDesign } from "@/games/fleet-puzzle/ui/fleet-puzzle-ground-design";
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
    retractedShipCount: number;
    boardRevision: string;
    onSelectMark: (mark: FleetPuzzlePlacedMark) => void;
    onTraceStroke: (stroke: FleetPuzzleStroke) => void;
    onEndStroke: () => void;
    onCancelStroke: () => void;
    onPressLine: (line: FleetPuzzleLine) => void;
  };

/** 盤の下の一覧（3rem）と、操作（ボタンの 3rem と上下の余白）の高さを残した、盤の一辺。 */
const BOARD_WIDTH =
  "min(100cqw, 100cqh - 6rem - var(--spacing-play-groups) - var(--spacing-play-controls), 44rem)";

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
  useFleetPuzzleSoundEffects(operation, progress, clearStepCount);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={FLEET_PUZZLE_DISPLAY_NAME}
      background={<FleetPuzzleGround />}
      groundDesign={fleetPuzzleGroundDesign}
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
      {/* 操作と一覧の左右の端を盤にそろえるため、どれも盤の幅を測れる1つの箱に入れる。 */}
      <div className="flex min-h-0 flex-1 flex-col max-sm:-mt-5 [container-type:size]">
        <main className="flex min-h-0 flex-1 flex-col items-center justify-center">
          <div className="aspect-square" style={{ width: BOARD_WIDTH }}>
            <FleetPuzzleClearAnimation
              active={progress === "clearing"}
              stepCount={clearStepCount}
              onComplete={onClearAnimationComplete}
            >
              <FleetPuzzleBoard
                view={view}
                operation={operation}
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
          <div className="px-3" style={{ width: BOARD_WIDTH }}>
            <FleetPuzzleFleetList fleet={view.fleet} />
          </div>
        </main>
        <footer className="flex shrink-0 justify-center pt-play-groups pb-play-controls">
          <div
            className="flex items-center gap-play-groups px-3"
            style={{ width: BOARD_WIDTH }}
          >
            <div className="shrink-0">
              <UndoButton disabled={!canUndo} onUndo={onUndo} />
            </div>
            <FleetPuzzleMarkToggle
              selectedMark={selectedMark}
              disabled={completed}
              onSelect={onSelectMark}
            />
          </div>
        </footer>
      </div>
    </GamePlayFrame>
  );
}
