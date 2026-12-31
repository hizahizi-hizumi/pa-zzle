import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import type {
  FleetPuzzleBoard as FleetPuzzleBoardState,
  FleetPuzzleLine,
  FleetPuzzleMarks,
  FleetPuzzlePlacedMark,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import type { FleetPuzzleStroke } from "@/games/fleet-puzzle/puzzle/transitions";
import { FleetPuzzleBoard } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard";
import { FleetPuzzleFleetList } from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList";
import { FleetPuzzleMarkToggle } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle";
import { fleetPuzzleGameIdentity } from "@/games/fleet-puzzle/ui/fleet-puzzle-game-identity";
import { FleetPuzzleResultScreen } from "@/games/fleet-puzzle/ui/result/FleetPuzzleResultScreen";
import { FLEET_PUZZLE_RETRACTED_SHIP_LABEL } from "@/games/fleet-puzzle/ui/score-vocabulary";
import { useFleetPuzzleSoundEffects } from "@/games/fleet-puzzle/ui/use-fleet-puzzle-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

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
  const view = createFleetPuzzleBoardView(board, marks, committedMarks);
  useFleetPuzzleSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={fleetPuzzleGameIdentity}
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
      <BoardClearAnimation
        active={progress === "clearing"}
        onComplete={onClearAnimationComplete}
      >
        {/* 操作と一覧の左右の端を盤にそろえるため、どれも盤の幅を測れる1つの箱に入れる。 */}
        <div className="flex min-h-0 flex-1 flex-col max-sm:-mt-5 [container-type:size]">
          <main className="flex min-h-0 flex-1 flex-col items-center justify-center">
            <div className="aspect-square" style={{ width: BOARD_WIDTH }}>
              <FleetPuzzleBoard
                view={view}
                operation={operation}
                completed={completed}
                selectedMark={selectedMark}
                boardRevision={boardRevision}
                interactionDisabled={completed}
                onTraceStroke={onTraceStroke}
                onEndStroke={onEndStroke}
                onCancelStroke={onCancelStroke}
                onPressClue={onPressLine}
              />
            </div>
            <div className="px-3" style={{ width: BOARD_WIDTH }}>
              <FleetPuzzleFleetList fleet={view.fleet} completed={completed} />
            </div>
          </main>
          <footer
            data-clear="vanish"
            inert={completed}
            className={cn(
              "flex shrink-0 justify-center pt-play-groups pb-play-controls",
              completed && "opacity-0",
            )}
          >
            <div
              className="flex items-center gap-play-groups px-3"
              style={{ width: BOARD_WIDTH }}
            >
              <div className="shrink-0">
                <UndoButton
                  // 消える途中で、押せないときの見た目へ替えない。
                  disabled={!canUndo && !completed}
                  onUndo={onUndo}
                />
              </div>
              <FleetPuzzleMarkToggle
                selectedMark={selectedMark}
                disabled={false}
                onSelect={onSelectMark}
              />
            </div>
          </footer>
        </div>
      </BoardClearAnimation>
    </GamePlayFrame>
  );
}
