import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import type { PackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import type { PackingPuzzleProblem } from "@/games/packing-puzzle/problem/problem";
import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import { useLidClosing } from "@/games/packing-puzzle/ui/board/clear/use-lid-closing";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { PackingPuzzleGround } from "@/games/packing-puzzle/ui/PackingPuzzleGround";
import { packingPuzzleGroundDesign } from "@/games/packing-puzzle/ui/packing-puzzle-ground-design";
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
  const lidClosing = useLidClosing(
    progress === "clearing",
    onClearAnimationComplete,
  );

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={PACKING_PUZZLE_DISPLAY_NAME}
      background={<PackingPuzzleGround />}
      groundDesign={packingPuzzleGroundDesign}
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
          lid={
            progress === "result" ? "closed" : lidClosing ? "closing" : "open"
          }
          hintsTurning
          onTapPiece={onTapPiece}
          onDropPiece={onDropPiece}
        />
      </main>
    </GamePlayFrame>
  );
}
