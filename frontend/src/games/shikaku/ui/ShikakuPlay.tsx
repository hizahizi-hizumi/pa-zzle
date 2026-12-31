import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { playClearAwayClassName } from "@/components/play-part-styles";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import type { ShikakuOperation } from "@/games/shikaku/play/shikaku-play-state";
import type { ShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import type {
  ShikakuBoard as ShikakuBoardState,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import { getBoardWidthWithin } from "@/games/shikaku/ui/board/board-geometry";
import { animateShikakuClear } from "@/games/shikaku/ui/board/clear/animate-clear";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import { ShikakuResultScreen } from "@/games/shikaku/ui/result/ShikakuResultScreen";
import { ShikakuStatusAnnouncement } from "@/games/shikaku/ui/ShikakuPlay/ShikakuStatusAnnouncement";
import { shikakuGameIdentity } from "@/games/shikaku/ui/shikaku-game-identity";
import { useShikakuSoundEffects } from "@/games/shikaku/ui/use-shikaku-sound-effects";
import { cn } from "@/lib/utils";

type ShikakuPlayProps = GamePlayScreenProps<ShikakuDifficulty, ShikakuResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: ShikakuBoardState;
    rectangles: readonly ShikakuDrawnRectangle[];
    operation: ShikakuOperation | null;
    onDrawRectangle: (rectangle: ShikakuRectangle) => void;
    onRemoveRectangle: (cellIndex: number) => void;
  };

export function ShikakuPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  rectangles,
  operation,
  canUndo,
  onDrawRectangle,
  onRemoveRectangle,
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
}: ShikakuPlayProps) {
  const { playDraftSound } = useShikakuSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={shikakuGameIdentity}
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
        <ShikakuResultScreen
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
      {/* 画面の端から始まるタッチはブラウザの戻る操作に取られるので、左右に 16px を残す。 */}
      <main className="flex min-h-0 flex-1 items-center justify-center px-4 [container-type:size]">
        <div
          style={{
            aspectRatio: `${board.columns} / ${board.rows}`,
            width: `min(42rem, ${getBoardWidthWithin(board, { width: "100cqw", height: "100cqh" })})`,
          }}
        >
          <BoardClearAnimation
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
            animate={animateShikakuClear}
            className="size-full"
          >
            <ShikakuBoard
              board={board}
              rectangles={rectangles}
              interactionDisabled={progress !== "playing"}
              completed={progress !== "playing"}
              onDrawRectangle={onDrawRectangle}
              onRemoveRectangle={onRemoveRectangle}
              onDraftResize={playDraftSound}
            />
          </BoardClearAnimation>
        </div>
        <ShikakuStatusAnnouncement
          operation={operation}
          solved={progress !== "playing"}
        />
      </main>
      <footer
        className={cn(
          "flex shrink-0 justify-center px-4 pt-5.5 pb-play-controls",
          progress === "clearing" && playClearAwayClassName,
        )}
      >
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}
