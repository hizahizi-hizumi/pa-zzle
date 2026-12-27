import type { CSSProperties } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import type {
  PearlLoopBoardOrigin,
  PearlLoopResult,
} from "@/games/pearl-loop/play/use-pearl-loop-play";
import type { PearlLoopBoard as PearlLoopBoardState } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import type { PearlLoopBoardStatus } from "@/games/pearl-loop/puzzle/rules";
import {
  getBoardAspectRatio,
  getBoardToPearlWidthRatio,
} from "@/games/pearl-loop/ui/board/board-geometry";
import { ClearSkipButton } from "@/games/pearl-loop/ui/board/ClearSkipButton";
import {
  PearlLoopBoard,
  type PearlLoopBoardStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import { PearlLoopGround } from "@/games/pearl-loop/ui/PearlLoopGround";
import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";
import { PearlLoopResultScreen } from "@/games/pearl-loop/ui/result/PearlLoopResultScreen";
import { usePearlLoopSoundEffects } from "@/games/pearl-loop/ui/use-pearl-loop-sound-effects";
import type {
  GamePlayScreenProps,
  GameProgress,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

type PearlLoopPlayProps = GamePlayScreenProps<
  PearlLoopDifficulty,
  PearlLoopResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: PearlLoopBoardState;
    edgeStates: PearlLoopEdgeStates;
    boardOrigin: PearlLoopBoardOrigin;
    boardStatus: PearlLoopBoardStatus;
    erasingEdges: readonly number[];
    onTapEdge: (edge: number) => void;
    onCycleEdge: (edge: number) => void;
    onBeginStroke: (cell: number) => void;
    onMoveStroke: (cell: number) => void;
    onEndStroke: () => void;
    onCancelStroke: () => void;
  };

const stageByProgress = {
  playing: "playing",
  clearing: "clearing",
  result: "constellation",
} as const satisfies Record<GameProgress, PearlLoopBoardStage>;

export function PearlLoopPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  edgeStates,
  boardOrigin,
  boardStatus,
  erasingEdges,
  canUndo,
  canRestart,
  onTapEdge,
  onCycleEdge,
  onBeginStroke,
  onMoveStroke,
  onEndStroke,
  onCancelStroke,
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
}: PearlLoopPlayProps) {
  usePearlLoopSoundEffects(board, edgeStates, boardOrigin, progress);

  const boardStyle = {
    "--board-aspect-ratio": getBoardAspectRatio(board),
    "--board-width-ratio": getBoardToPearlWidthRatio(board),
  } as CSSProperties;

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={PEARL_LOOP_DISPLAY_NAME}
      background={<PearlLoopGround />}
      groundDesign={pearlLoopGroundDesign}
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
        <PearlLoopResultScreen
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
      <div className="relative flex min-h-0 flex-1 flex-col">
        {/* 盤の外まで広げた押せる範囲を、見出しと待ったのボタンに重ねないために切り取る。 */}
        <main
          // 盤の絵の余白が入るだけ、見出しの下の空きへ広げる。
          className="-mt-[8.5px] flex min-h-0 flex-1 items-center justify-center overflow-clip px-6 [container-type:size]"
        >
          <div
            // 端のマスの真珠の縁を、画面の左右の余白にそろえる。
            className="aspect-(--board-aspect-ratio) w-[min(100cqw*var(--board-width-ratio),100cqh*var(--board-aspect-ratio),40rem)] shrink-0"
            style={boardStyle}
          >
            <PearlLoopBoard
              board={board}
              edgeStates={edgeStates}
              status={boardStatus}
              stage={stageByProgress[progress]}
              erasingEdges={erasingEdges}
              interactionDisabled={progress !== "playing"}
              onTapEdge={onTapEdge}
              onCycleEdge={onCycleEdge}
              onBeginStroke={onBeginStroke}
              onMoveStroke={onMoveStroke}
              onEndStroke={onEndStroke}
              onCancelStroke={onCancelStroke}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </div>
        </main>
        <footer className="flex shrink-0 justify-center px-4 pt-[13.5px] pb-play-controls">
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </footer>
        {progress === "clearing" && (
          <ClearSkipButton onSkip={onClearAnimationComplete} />
        )}
      </div>
    </GamePlayFrame>
  );
}
