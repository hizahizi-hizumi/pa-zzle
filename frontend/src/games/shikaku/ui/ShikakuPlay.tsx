import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import type { ShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import type {
  ShikakuBoard as ShikakuBoardState,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuRectangleView } from "@/games/shikaku/session/session";
import { getBoardWidthWithin } from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuClearAnimation } from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import { ShikakuResultScreen } from "@/games/shikaku/ui/result/ShikakuResultScreen";
import { ShikakuGround } from "@/games/shikaku/ui/ShikakuGround";

type ShikakuPlayProps = GamePlayScreenProps<ShikakuDifficulty, ShikakuResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: ShikakuBoardState;
    rectangles: readonly ShikakuRectangleView[];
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
  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={SHIKAKU_DISPLAY_NAME}
      background={<ShikakuGround />}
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
      <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size]">
        <div
          style={{
            aspectRatio: `${board.columns} / ${board.rows}`,
            width: `min(42rem, ${getBoardWidthWithin(board, { width: "100cqw", height: "100cqh" })})`,
          }}
        >
          <ShikakuClearAnimation
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
          >
            <ShikakuBoard
              board={board}
              rectangles={rectangles}
              interactionDisabled={progress !== "playing"}
              onDrawRectangle={onDrawRectangle}
              onRemoveRectangle={onRemoveRectangle}
            />
          </ShikakuClearAnimation>
        </div>
      </main>
      <footer className="grid h-28 shrink-0 items-end px-4 pb-2">
        <div className="flex h-14 items-center justify-center">
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </div>
      </footer>
    </GamePlayFrame>
  );
}
