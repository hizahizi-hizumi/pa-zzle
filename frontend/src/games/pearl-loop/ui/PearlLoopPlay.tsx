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
import type {
  PearlLoopCycleDirection,
  PearlLoopInputMode,
} from "@/games/pearl-loop/puzzle/transitions";
import {
  getBoardAspectRatio,
  getBoardToPearlWidthRatio,
} from "@/games/pearl-loop/ui/board/board-geometry";
import { ClearSkipButton } from "@/games/pearl-loop/ui/board/ClearSkipButton";
import {
  PearlLoopBoard,
  type PearlLoopBoardStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import { PearlLoopCrossInputToggle } from "@/games/pearl-loop/ui/PearlLoopCrossInputToggle";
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
    inputMode: PearlLoopInputMode;
    onToggleCrossInput: () => void;
    onCycleEdge: (edge: number, direction: PearlLoopCycleDirection) => void;
    onBeginStroke: (cell: number) => void;
    onMoveStroke: (cell: number) => void;
    onEndStroke: () => void;
  };

const stageByProgress = {
  playing: "playing",
  clearing: "clearing",
  result: "completed",
} as const satisfies Record<GameProgress, PearlLoopBoardStage>;

/** 箱の幅からは `px-6` の左右の合計（3rem）を、箱の高さからは、操作の並びの高さ（`h-12` の 3rem）とその上下の余白を引いて求める。 */
const BOARD_WIDTH =
  "min((100cqw - 3rem) * var(--board-width-ratio), (100cqh - 13.5px - 3rem - var(--spacing-play-controls)) * var(--board-aspect-ratio), 40rem)";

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
  inputMode,
  canUndo,
  canRestart,
  onToggleCrossInput,
  onCycleEdge,
  onBeginStroke,
  onMoveStroke,
  onEndStroke,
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
      {/* 操作の左右の端を盤にそろえるため、どちらも盤の幅を測れる1つの箱に入れる。 */}
      <div
        // 盤の絵の余白が入るだけ、見出しの下の空きへ広げる。
        className="relative -mt-[8.5px] flex min-h-0 flex-1 flex-col items-center [container-type:size]"
        style={boardStyle}
      >
        {/* 盤の外まで広げた押せる範囲を、見出しと盤の下の操作に重ねないために切り取る。 */}
        <main className="flex min-h-0 w-full flex-1 items-center justify-center overflow-clip px-6">
          <div
            // 端のマスの真珠の縁を、画面の左右の余白にそろえる。
            className="aspect-(--board-aspect-ratio) shrink-0"
            style={{ width: BOARD_WIDTH }}
          >
            <PearlLoopBoard
              board={board}
              edgeStates={edgeStates}
              status={boardStatus}
              stage={stageByProgress[progress]}
              inputMode={inputMode}
              interactionDisabled={progress !== "playing"}
              onCycleEdge={onCycleEdge}
              onBeginStroke={onBeginStroke}
              onMoveStroke={onMoveStroke}
              onEndStroke={onEndStroke}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </div>
        </main>
        <footer
          className="mt-[13.5px] mb-play-controls flex h-12 shrink-0 items-center justify-between"
          style={{ width: `calc(${BOARD_WIDTH} / var(--board-width-ratio))` }}
        >
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
          <div className="w-1/3 min-w-24">
            <PearlLoopCrossInputToggle
              inputMode={inputMode}
              disabled={progress !== "playing"}
              onToggle={onToggleCrossInput}
            />
          </div>
        </footer>
        {progress === "clearing" && (
          <ClearSkipButton onSkip={onClearAnimationComplete} />
        )}
      </div>
    </GamePlayFrame>
  );
}
