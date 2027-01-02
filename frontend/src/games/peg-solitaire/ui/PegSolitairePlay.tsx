import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import type {
  PegSolitaireOperation,
  PegSolitaireResult,
} from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import type {
  PegSolitaireBoard as PegSolitaireBoardShape,
  PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import { PegSolitaireClearAnimation } from "@/games/peg-solitaire/ui/board/clear/PegSolitaireClearAnimation";
import { PegSolitaireBoard } from "@/games/peg-solitaire/ui/board/PegSolitaireBoard";
import { PegSolitaireUndoBar } from "@/games/peg-solitaire/ui/PegSolitaireUndoBar";
import { pegSolitaireGameIdentity } from "@/games/peg-solitaire/ui/peg-solitaire-game-identity";
import { PegSolitaireResultScreen } from "@/games/peg-solitaire/ui/result/PegSolitaireResultScreen";
import { usePegSolitaireSoundEffects } from "@/games/peg-solitaire/ui/use-peg-solitaire-sound-effects";
import { useStuckNotice } from "@/games/peg-solitaire/ui/use-stuck-notice";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

type PegSolitairePlayProps = GamePlayScreenProps<
  PegSolitaireDifficulty,
  PegSolitaireResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: PegSolitaireBoardShape;
    pegs: PegSolitairePegs;
    selectedHoleIndex: number | null;
    operation: PegSolitaireOperation | null;
    isStuck: boolean;
    onOperate: (action: PegSolitaireAction) => void;
  };

export function PegSolitairePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  pegs,
  selectedHoleIndex,
  operation,
  isStuck,
  onOperate,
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
}: PegSolitairePlayProps) {
  const stuckNoticeShown = useStuckNotice(isStuck, pegs);
  usePegSolitaireSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={pegSolitaireGameIdentity}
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
        <PegSolitaireResultScreen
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
      {/* 画面の端から始まる指はブラウザの戻る操作に取られるので、左右に余白を空ける。 */}
      <main className="min-h-0 flex-1 touch-none px-4 pb-3">
        <div className="mx-auto size-full max-w-160">
          <PegSolitaireClearAnimation
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
          >
            <PegSolitaireBoard
              board={board}
              pegs={pegs}
              selectedHoleIndex={selectedHoleIndex}
              operation={operation}
              interactionDisabled={progress !== "playing"}
              onOperate={onOperate}
            />
          </PegSolitaireClearAnimation>
        </div>
      </main>
      <footer className="shrink-0 px-4 pb-play-controls">
        <PegSolitaireUndoBar
          stuckNoticeShown={stuckNoticeShown}
          canUndo={canUndo}
          onUndo={onUndo}
        />
      </footer>
    </GamePlayFrame>
  );
}
