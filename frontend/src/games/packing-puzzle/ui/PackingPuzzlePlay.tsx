import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import type { PackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import type { PackingPuzzleProblem } from "@/games/packing-puzzle/problem/problem";
import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import { PackingPuzzleClearAnimation } from "@/games/packing-puzzle/ui/board/clear/PackingPuzzleClearAnimation";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { PackingPuzzleGround } from "@/games/packing-puzzle/ui/PackingPuzzleGround";
import { PackingPuzzleResultScreen } from "@/games/packing-puzzle/ui/result/PackingPuzzleResultScreen";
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
    onTapPiece: (pieceIndex: number) => void;
    onDropPiece: (pieceIndex: number, position: PackingPuzzleCell) => void;
  };

export function PackingPuzzlePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  problem,
  puzzleState,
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
  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={PACKING_PUZZLE_DISPLAY_NAME}
      background={<PackingPuzzleGround />}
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
        <PackingPuzzleClearAnimation
          active={progress === "clearing"}
          onComplete={onClearAnimationComplete}
        >
          <PackingPuzzleBoard
            board={problem}
            puzzleState={puzzleState}
            interactionDisabled={progress !== "playing"}
            onTapPiece={onTapPiece}
            onDropPiece={onDropPiece}
          />
        </PackingPuzzleClearAnimation>
      </main>
    </GamePlayFrame>
  );
}
