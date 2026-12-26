import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import type { ShikakuOperation } from "@/games/shikaku/play/shikaku-play-state";
import type { ShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import type {
  ShikakuBoard as ShikakuBoardState,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/rooms";
import { getBoardWidthWithin } from "@/games/shikaku/ui/board/board-geometry";
import { listShikakuClearSteps } from "@/games/shikaku/ui/board/clear/clear-steps";
import { ShikakuClearAnimation } from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import { ShikakuResultScreen } from "@/games/shikaku/ui/result/ShikakuResultScreen";
import { ShikakuGround } from "@/games/shikaku/ui/ShikakuGround";
import { ShikakuStatusAnnouncement } from "@/games/shikaku/ui/ShikakuPlay/ShikakuStatusAnnouncement";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";
import { useShikakuSoundEffects } from "@/games/shikaku/ui/use-shikaku-sound-effects";

type ShikakuPlayProps = GamePlayScreenProps<ShikakuDifficulty, ShikakuResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: ShikakuBoardState;
    rectangles: readonly ShikakuDrawnRectangle[];
    history: readonly (readonly ShikakuDrawnRectangle[])[];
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
  history,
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
  const { stepCount } = listShikakuClearSteps(rectangles);
  const { playDraftSound } = useShikakuSoundEffects(
    operation,
    progress,
    stepCount,
  );

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={SHIKAKU_DISPLAY_NAME}
      background={<ShikakuGround />}
      groundDesign={shikakuGroundDesign}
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
          <ShikakuClearAnimation
            active={progress === "clearing"}
            stepCount={stepCount}
            onComplete={onClearAnimationComplete}
          >
            <ShikakuBoard
              board={board}
              rectangles={rectangles}
              history={history}
              interactionDisabled={progress !== "playing"}
              completed={progress !== "playing"}
              onDrawRectangle={onDrawRectangle}
              onRemoveRectangle={onRemoveRectangle}
              onDraftResize={playDraftSound}
            />
          </ShikakuClearAnimation>
        </div>
        <ShikakuStatusAnnouncement
          operation={operation}
          solved={progress !== "playing"}
        />
      </main>
      <footer className="flex shrink-0 justify-center px-4 pt-5.5 pb-play-controls">
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}
