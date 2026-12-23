import { useRef } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { BoardTraceStep } from "@/games/board-finger-trace";
import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import type {
  LineConnectPlayNotice,
  LineConnectResult,
} from "@/games/line-connect/play/use-line-connect-play";
import type {
  LineConnectBoard as LineConnectBoardState,
  LineConnectDirection,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import { listLineConnectLeftoverCells } from "@/games/line-connect/puzzle/rules";
import { LineConnectBoard } from "@/games/line-connect/ui/board/LineConnectBoard";
import { LineConnectGround } from "@/games/line-connect/ui/LineConnectGround";
import { LineConnectStatusAnnouncement } from "@/games/line-connect/ui/LineConnectPlay/LineConnectStatusAnnouncement";
import { LineConnectResultScreen } from "@/games/line-connect/ui/result/LineConnectResultScreen";
import { LINE_CONNECT_REROUTE_LABEL } from "@/games/line-connect/ui/score-vocabulary";
import { useLineConnectArrowKeys } from "@/games/line-connect/ui/use-line-connect-arrow-keys";
import { useLineConnectSoundEffects } from "@/games/line-connect/ui/use-line-connect-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type LineConnectPlayProps = GamePlayScreenProps<
  LineConnectDifficulty,
  LineConnectResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: LineConnectBoardState;
    drawing: LineConnectDrawing;
    notice: LineConnectPlayNotice | null;
    rerouteCount: number;
    undoCount: number;
    onBeginStroke: (cell: number) => void;
    onTraceStroke: (steps: readonly BoardTraceStep[]) => void;
    onEndStroke: () => void;
    onCancelStroke: () => void;
    onMoveSelection: (direction: LineConnectDirection) => void;
    onReleaseSelection: () => void;
  };

export function LineConnectPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  drawing,
  notice,
  rerouteCount,
  undoCount,
  canUndo,
  canRestart,
  onBeginStroke,
  onTraceStroke,
  onEndStroke,
  onCancelStroke,
  onMoveSelection,
  onReleaseSelection,
  onUndo,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: LineConnectPlayProps) {
  const playAreaRef = useRef<HTMLElement>(null);
  const playing = progress === "playing";
  useLineConnectArrowKeys({
    enabled: playing,
    board,
    lineSelected: drawing.selectedCell !== null,
    getScope: () => playAreaRef.current,
    onMoveSelection,
  });

  useLineConnectSoundEffects(notice, progress, board.pairs.length);

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={LINE_CONNECT_DISPLAY_NAME}
      background={<LineConnectGround />}
      metrics={[
        {
          type: "count",
          label: LINE_CONNECT_REROUTE_LABEL,
          count: rerouteCount,
        },
        { type: "elapsed-time", elapsedMs },
        { type: "count", label: PLAY_OPERATION_LABELS.undo, count: undoCount },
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
        <LineConnectResultScreen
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
      {/* 画面端から始まるタッチはブラウザの戻る操作に取られるので、盤面の左右に余白を残す。 */}
      <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size] sm:px-6">
        <div
          className="relative"
          style={{
            aspectRatio: `${board.width} / ${board.height}`,
            width: `min(100cqw, calc(100cqh * ${board.width / board.height}), 40rem)`,
          }}
        >
          <LineConnectBoard
            board={board}
            drawing={drawing}
            notice={notice}
            solved={!playing}
            clearing={progress === "clearing"}
            interactionDisabled={!playing}
            onBeginStroke={onBeginStroke}
            onTraceStroke={onTraceStroke}
            onEndStroke={onEndStroke}
            onCancelStroke={onCancelStroke}
            onReleaseSelection={onReleaseSelection}
            onClearAnimationComplete={onClearAnimationComplete}
          />
        </div>
        <LineConnectStatusAnnouncement
          board={board}
          notice={notice}
          leftoverCellCount={
            listLineConnectLeftoverCells(board, drawing.lines).length
          }
          solved={!playing}
        />
      </main>
      <footer className="grid h-28 shrink-0 items-end px-4 pb-2">
        <div className="flex h-14 items-center justify-center">
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </div>
      </footer>
    </GamePlayFrame>
  );
}
