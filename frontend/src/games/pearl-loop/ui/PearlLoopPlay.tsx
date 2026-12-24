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
import { getBoardAspectRatio } from "@/games/pearl-loop/ui/board/board-geometry";
import { ClearSkipButton } from "@/games/pearl-loop/ui/board/ClearSkipButton";
import {
  PearlLoopBoard,
  type PearlLoopBoardStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import { PearlLoopGround } from "@/games/pearl-loop/ui/PearlLoopGround";
import { PearlLoopResultScreen } from "@/games/pearl-loop/ui/result/PearlLoopResultScreen";
import { TrialGround } from "@/games/pearl-loop/ui/trial/TrialGround";
import { TrialWorldSwitch } from "@/games/pearl-loop/ui/trial/TrialWorldSwitch";
import { useTrialWorldId } from "@/games/pearl-loop/ui/trial/trial-world-choice";
import { trialWorlds } from "@/games/pearl-loop/ui/trial/trial-worlds";
import { usePearlLoopSoundEffects } from "@/games/pearl-loop/ui/use-pearl-loop-sound-effects";
import type {
  GamePlayScreenProps,
  GameProgress,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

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
  result: "necklace",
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

  const trialWorldId = useTrialWorldId();
  const trialWorld = trialWorlds[trialWorldId];
  // 結果の画面へ移るまでの間は、`result` が `null` のまま、完成した盤面を見せ続ける。
  const showsResult = progress === "result" && result !== null;
  const onDarkGround = trialWorld?.tone === "dark" && !showsResult;

  const boardStyle = {
    "--board-aspect-ratio": getBoardAspectRatio(board),
  } as CSSProperties;

  return (
    <div
      className={cn("contents", onDarkGround && "dark text-foreground")}
      style={
        onDarkGround
          ? ({ "--background": trialWorld.colors.ground } as CSSProperties)
          : undefined
      }
    >
      <GamePlayFrame
        progress={progress}
        result={result}
        title={PEARL_LOOP_DISPLAY_NAME}
        background={
          trialWorld ? <TrialGround world={trialWorld} /> : <PearlLoopGround />
        }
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
          <main className="flex min-h-0 flex-1 items-center justify-center overflow-clip px-4 py-2 [container-type:size]">
            <div
              className="aspect-(--board-aspect-ratio) w-[min(100cqw,100cqh*var(--board-aspect-ratio),40rem)]"
              style={boardStyle}
            >
              <PearlLoopBoard
                trialWorld={trialWorld}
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
          <footer className="grid h-28 shrink-0 items-end px-4 pb-2">
            <div
              className="flex h-14 items-center justify-center"
              style={
                onDarkGround
                  ? ({
                      "--background": "#fff",
                      color: "#000",
                    } as CSSProperties)
                  : undefined
              }
            >
              <UndoButton disabled={!canUndo} onUndo={onUndo} />
            </div>
          </footer>
          <TrialWorldSwitch worldId={trialWorldId} />
          {progress === "clearing" && (
            <ClearSkipButton onSkip={onClearAnimationComplete} />
          )}
        </div>
      </GamePlayFrame>
    </div>
  );
}
