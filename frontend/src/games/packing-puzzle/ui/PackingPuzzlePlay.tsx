import { useClearHold } from "@/components/clear-hold";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import type { PackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import type { PackingPuzzleProblem } from "@/games/packing-puzzle/problem/problem";
import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import { packingPuzzleClearHold } from "@/games/packing-puzzle/ui/board/clear/clear-timing";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { packingPuzzleGameIdentity } from "@/games/packing-puzzle/ui/packing-puzzle-game-identity";
import { PackingPuzzleResultScreen } from "@/games/packing-puzzle/ui/result/PackingPuzzleResultScreen";
import { usePackingPuzzleSoundEffects } from "@/games/packing-puzzle/ui/use-packing-puzzle-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";

type PackingPuzzlePlayProps = GamePlayScreenProps<
  PackingPuzzleDifficulty,
  PackingPuzzleResult
> &
  RestartableGamePlayScreenProps & {
    problem: PackingPuzzleProblem;
    puzzleState: PackingPuzzleState;
    operation: PackingPuzzleOperation | null;
    onTapPiece: (pieceIndex: number) => void;
    /** `position` が `null` なら、手元で離した。 */
    onDropPiece: (
      pieceIndex: number,
      position: PackingPuzzleCell | null,
    ) => void;
  };

export function PackingPuzzlePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  problem,
  puzzleState,
  operation,
  canRestart,
  onTapPiece,
  onDropPiece,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: PackingPuzzlePlayProps) {
  usePackingPuzzleSoundEffects(operation, progress);
  useClearHold(
    progress === "clearing",
    packingPuzzleClearHold,
    onClearAnimationComplete,
  );

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={packingPuzzleGameIdentity}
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
        <PackingPuzzleResultScreen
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
        <PackingPuzzleBoard
          board={problem}
          puzzleState={puzzleState}
          operation={operation}
          interactionDisabled={progress !== "playing"}
          hintsTurning
          onTapPiece={onTapPiece}
          onDropPiece={onDropPiece}
        />
      </main>
    </GamePlayFrame>
  );
}
