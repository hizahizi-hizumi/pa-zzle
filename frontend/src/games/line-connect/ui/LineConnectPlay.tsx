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
import { LINE_CONNECT_CLOTH_MARGIN } from "@/games/line-connect/ui/board/figure-geometry";
import { LineConnectBoard } from "@/games/line-connect/ui/board/LineConnectBoard";
import { LineConnectGround } from "@/games/line-connect/ui/LineConnectGround";
import { LineConnectStatusAnnouncement } from "@/games/line-connect/ui/LineConnectPlay/LineConnectStatusAnnouncement";
import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";
import { LineConnectResultScreen } from "@/games/line-connect/ui/result/LineConnectResultScreen";
import { LINE_CONNECT_REROUTE_LABEL } from "@/games/line-connect/ui/score-vocabulary";
import { useLineConnectArrowKeys } from "@/games/line-connect/ui/use-line-connect-arrow-keys";
import { useLineConnectSoundEffects } from "@/games/line-connect/ui/use-line-connect-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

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
    onBeginStroke: (cell: number) => void;
    onTraceStroke: (steps: readonly BoardTraceStep[]) => void;
    onEndStroke: () => void;
    onCancelStroke: () => void;
    onMoveSelection: (direction: LineConnectDirection) => void;
    onReleaseSelection: () => void;
  };

/** 盤面のまわりの余白のうち、布がはみ出してよい幅。 */
const CLOTH_OVERHANG_PX = 8;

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

  const { skipClearSound } = useLineConnectSoundEffects(
    notice,
    progress,
    board.pairs.length,
  );

  // 布は盤面の外へ出る。マスの大きい盤面でも、布の縁を余白の中に収める。
  const cellSide = `min(${[
    `100cqw / ${board.width}`,
    `100cqh / ${board.height}`,
    `(100cqw + ${CLOTH_OVERHANG_PX * 2}px) / ${board.width + LINE_CONNECT_CLOTH_MARGIN * 2}`,
    `(100cqh + ${CLOTH_OVERHANG_PX * 2}px) / ${board.height + LINE_CONNECT_CLOTH_MARGIN * 2}`,
    `40rem / ${board.width}`,
  ].join(", ")})`;

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={LINE_CONNECT_DISPLAY_NAME}
      background={<LineConnectGround />}
      groundDesign={lineConnectGroundDesign}
      metrics={[
        {
          type: "count",
          label: LINE_CONNECT_REROUTE_LABEL,
          count: rerouteCount,
        },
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
            width: `calc(${cellSide} * ${board.width})`,
            height: `calc(${cellSide} * ${board.height})`,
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
            onClearSkip={skipClearSound}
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
