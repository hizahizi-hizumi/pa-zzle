import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import type {
  TsumeReversiOperation,
  TsumeReversiResult,
} from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type {
  TsumeReversiBoard as TsumeReversiBoardStones,
  TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import type { TsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";
import { TsumeReversiClearAnimation } from "@/games/tsume-reversi/ui/board/clear/TsumeReversiClearAnimation";
import { TsumeReversiBoard } from "@/games/tsume-reversi/ui/board/TsumeReversiBoard";
import { TsumeReversiResultScreen } from "@/games/tsume-reversi/ui/result/TsumeReversiResultScreen";
import { TsumeReversiPlayStatus } from "@/games/tsume-reversi/ui/TsumeReversiPlayStatus";
import { tsumeReversiGameIdentity } from "@/games/tsume-reversi/ui/tsume-reversi-game-identity";

type TsumeReversiPlayProps = GamePlayScreenProps<
  TsumeReversiDifficulty,
  TsumeReversiResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: TsumeReversiBoardStones;
    phase: TsumeReversiSessionPhase;
    passedSide: TsumeReversiSide | null;
    lastPlacedCellIndex: number | null;
    operation: TsumeReversiOperation | null;
    onPlaceStone: (cellIndex: number) => void;
  };

export function TsumeReversiPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  phase,
  passedSide,
  lastPlacedCellIndex,
  operation,
  onPlaceStone,
  canUndo,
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
}: TsumeReversiPlayProps) {
  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={tsumeReversiGameIdentity}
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
        <TsumeReversiResultScreen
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
      <main className="flex min-h-0 flex-1 flex-col px-3">
        <TsumeReversiPlayStatus phase={phase} passedSide={passedSide} />
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <div className="aspect-square w-[min(100cqw,100cqh,40rem)]">
            <TsumeReversiClearAnimation
              active={progress === "clearing"}
              lastPlacedCellIndex={lastPlacedCellIndex}
              onComplete={onClearAnimationComplete}
            >
              <TsumeReversiBoard
                board={board}
                lastPlacedCellIndex={lastPlacedCellIndex}
                interactionDisabled={progress !== "playing"}
                operation={operation}
                onPressCell={onPlaceStone}
              />
            </TsumeReversiClearAnimation>
          </div>
        </div>
      </main>
      <footer className="flex shrink-0 justify-center pt-5.5 pb-play-controls">
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}
