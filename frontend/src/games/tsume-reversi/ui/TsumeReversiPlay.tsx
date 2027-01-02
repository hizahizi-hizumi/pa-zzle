import { GamePlayFrame } from "@/components/GamePlayFrame";
import { playPartStyles } from "@/components/play-part-styles";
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
import { TsumeReversiTurnStone } from "@/games/tsume-reversi/ui/TsumeReversiTurnStone";
import { tsumeReversiGameIdentity } from "@/games/tsume-reversi/ui/tsume-reversi-game-identity";
import { useSettledStuck } from "@/games/tsume-reversi/ui/use-settled-stuck";
import {
  playWhitesRemainedSound,
  useTsumeReversiSoundEffects,
} from "@/games/tsume-reversi/ui/use-tsume-reversi-sound-effects";
import { cn } from "@/lib/utils";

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

const passLabels = {
  black: "黒は休み",
  white: "白は休み",
} as const satisfies Record<TsumeReversiSide, string>;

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
  const stuckShown = useSettledStuck(phase, operation, playWhitesRemainedSound);
  useTsumeReversiSoundEffects(operation, progress);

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
      <main className="flex min-h-0 flex-1 items-center justify-center px-3 [container-type:size]">
        <div className="flex flex-col items-center gap-3">
          <TsumeReversiTurnStone
            side={phase === "black" || phase === "white" ? phase : null}
            passedSide={passedSide}
            operation={operation}
          />
          {/* 次に打つ石の2rem と、盤との間の0.75rem を除いた高さに収める。 */}
          <div className="aspect-square w-[min(100cqw,100cqh-2.75rem,40rem)]">
            <TsumeReversiClearAnimation
              active={progress === "clearing"}
              lastMove={
                operation?.type === "placed" ? operation.placement : null
              }
              onComplete={onClearAnimationComplete}
            >
              <TsumeReversiBoard
                board={board}
                lastPlacedCellIndex={lastPlacedCellIndex}
                interactionDisabled={progress !== "playing"}
                inputPaused={phase === "white"}
                remainingWhitesShown={stuckShown}
                operation={operation}
                onPressCell={onPlaceStone}
              />
            </TsumeReversiClearAnimation>
          </div>
        </div>
      </main>
      <footer className="flex shrink-0 flex-col items-center pt-1 pb-play-controls">
        {/* 戻して別の手を探すしかないので、待ったのすぐ上に出す。 */}
        <p
          role="status"
          className={cn("h-5.5 text-supporting", playPartStyles.given)}
        >
          {stuckShown && "黒も白も打てません"}
          {passedSide !== null && (
            <span className="sr-only">{passLabels[passedSide]}</span>
          )}
        </p>
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}
