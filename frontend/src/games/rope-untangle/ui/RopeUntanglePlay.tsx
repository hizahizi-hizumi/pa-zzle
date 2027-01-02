import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { getFittedBoardStyle } from "@/games/fitted-board-style";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import type { RopeUntanglePlayNotice } from "@/games/rope-untangle/play/board-play-state";
import type { RopeUntangleResult } from "@/games/rope-untangle/play/use-rope-untangle-play";
import type {
  RopeUntangleBoard as RopeUntangleBoardShape,
  RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import {
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { RopeUntangleBoard } from "@/games/rope-untangle/ui/board/RopeUntangleBoard";
import { RopeUntangleResultScreen } from "@/games/rope-untangle/ui/result/RopeUntangleResultScreen";
import { ropeUntangleGameIdentity } from "@/games/rope-untangle/ui/rope-untangle-game-identity";
import { useRopeUntangleSoundEffects } from "@/games/rope-untangle/ui/use-rope-untangle-sound-effects";

type RopeUntanglePlayProps = GamePlayScreenProps<
  RopeUntangleDifficulty,
  RopeUntangleResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: RopeUntangleBoardShape;
    ropes: RopeUntangleRopes;
    moveCount: number;
    selectedHole: number | null;
    notice: RopeUntanglePlayNotice | null;
    onPressHole: (hole: number) => void;
    onDropEnd: (fromHole: number, toHole: number | null) => void;
    onReleaseSelection: () => void;
  };

// 長い辺（縦）の上限を、ほかのゲームの盤面の長い辺と同じ 44rem にそろえる。
const boardBoxStyle = getFittedBoardStyle(
  { width: ROPE_UNTANGLE_BOARD_WIDTH, height: ROPE_UNTANGLE_BOARD_HEIGHT },
  { maxWidth: "33rem" },
);

export function RopeUntanglePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  ropes,
  moveCount,
  selectedHole,
  notice,
  onPressHole,
  onDropEnd,
  onReleaseSelection,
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
}: RopeUntanglePlayProps) {
  const { skipClearSound } = useRopeUntangleSoundEffects(notice, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={ropeUntangleGameIdentity}
      metrics={[
        { type: "count", label: "手数", count: moveCount },
        { type: "elapsed-time", elapsedMs },
      ]}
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
        <RopeUntangleResultScreen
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
      {/* 画面の端から始まるタッチはブラウザの戻る操作に取られるので、盤の左右を空ける。 */}
      <main className="min-h-0 flex-1 px-4 sm:px-6">
        <div className="flex size-full items-center justify-center [container-type:size]">
          <div style={boardBoxStyle}>
            <RopeUntangleBoard
              board={board}
              ropes={ropes}
              selectedHole={selectedHole}
              blockNotice={notice?.type === "blocked" ? notice : null}
              interactionDisabled={progress !== "playing"}
              clearing={progress === "clearing"}
              onPressHole={onPressHole}
              onDropEnd={onDropEnd}
              onReleaseSelection={onReleaseSelection}
              onClearSkip={skipClearSound}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </div>
        </div>
      </main>
      <footer className="flex shrink-0 justify-center px-4 pt-5.5 pb-play-controls">
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}
