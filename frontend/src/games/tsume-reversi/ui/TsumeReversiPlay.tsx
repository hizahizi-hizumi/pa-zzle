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
import { TsumeReversiTurnStone } from "@/games/tsume-reversi/ui/TsumeReversiTurnStone";
import { tsumeReversiGameIdentity } from "@/games/tsume-reversi/ui/tsume-reversi-game-identity";
import { useSettledStuck } from "@/games/tsume-reversi/ui/use-settled-stuck";
import {
  playWhitesRemainedSound,
  useTsumeReversiSoundEffects,
} from "@/games/tsume-reversi/ui/use-tsume-reversi-sound-effects";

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

function getTurnStoneSide(
  phase: TsumeReversiSessionPhase,
  operation: TsumeReversiOperation | null,
  stuckShown: boolean,
): TsumeReversiSide | null {
  switch (phase) {
    case "black":
    case "white":
      return phase;
    case "stuck":
      return !stuckShown && operation?.type === "placed"
        ? operation.placement.side
        : null;
    case "cleared":
      return null;
  }
}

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
        {/* 盤の一辺の12分の1の、次に打つ石と、盤との間を合わせた高さに収める。 */}
        <div className="flex w-[min(100cqw,(100cqh-var(--spacing-play-groups))*12/13,40rem)] flex-col items-center gap-play-groups">
          <TsumeReversiTurnStone
            side={getTurnStoneSide(phase, operation, stuckShown)}
            passedSide={passedSide}
            operation={operation}
          />
          <div className="aspect-square w-full">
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
                passedSide={passedSide}
                onPressCell={onPlaceStone}
              />
            </TsumeReversiClearAnimation>
          </div>
        </div>
      </main>
      <footer className="flex shrink-0 justify-center pt-play-groups pb-play-controls">
        <p role="status" className="sr-only">
          {stuckShown && "黒も白も打てません"}
          {passedSide !== null && passLabels[passedSide]}
        </p>
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}
