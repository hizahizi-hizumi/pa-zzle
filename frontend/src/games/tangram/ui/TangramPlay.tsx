import { useClearHold } from "@/components/clear-hold";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import type { TangramOperation } from "@/games/tangram/play/operation";
import type { TangramResult } from "@/games/tangram/play/use-tangram-play";
import type { TangramProblem } from "@/games/tangram/problem/problem";
import type { TangramState } from "@/games/tangram/puzzle/board";
import type { DecimalPoint } from "@/games/tangram/puzzle/geometry";
import { tangramClearHold } from "@/games/tangram/ui/board/clear/clear-timing";
import { solvedViewByProgress } from "@/games/tangram/ui/board/clear/solved-view";
import { TangramBoard } from "@/games/tangram/ui/board/TangramBoard";
import { TangramResultScreen } from "@/games/tangram/ui/result/TangramResultScreen";
import { tangramGameIdentity } from "@/games/tangram/ui/tangram-game-identity";
import { useTangramSoundEffects } from "@/games/tangram/ui/use-tangram-sound-effects";

type TangramPlayProps = GamePlayScreenProps<TangramDifficulty, TangramResult> &
  RestartableGamePlayScreenProps & {
    problem: TangramProblem;
    puzzleState: TangramState;
    operation: TangramOperation | null;
    onTapPiece: (pieceIndex: number) => void;
    onFlipPiece: (pieceIndex: number) => void;
    /** `center` は、離したピースの中心の、影の座標での位置。 */
    onDropPiece: (pieceIndex: number, center: DecimalPoint) => void;
  };

export function TangramPlay({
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
  onFlipPiece,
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
}: TangramPlayProps) {
  useTangramSoundEffects(operation, progress);
  useClearHold(
    progress === "clearing",
    tangramClearHold,
    onClearAnimationComplete,
  );

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={tangramGameIdentity}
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
        <TangramResultScreen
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
      <main className="min-h-0 flex-1 touch-none px-4 pb-play-controls">
        <TangramBoard
          board={problem}
          puzzleState={puzzleState}
          operation={operation}
          interactionDisabled={progress !== "playing"}
          solvedView={solvedViewByProgress[progress]}
          onTapPiece={onTapPiece}
          onFlipPiece={onFlipPiece}
          onDropPiece={onDropPiece}
        />
      </main>
    </GamePlayFrame>
  );
}
