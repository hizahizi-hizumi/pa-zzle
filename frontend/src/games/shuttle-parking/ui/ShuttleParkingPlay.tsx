import { useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import type { ShuttleParkingDifficulty } from "@/games/shuttle-parking/difficulty";
import { SHUTTLE_PARKING_DISPLAY_NAME } from "@/games/shuttle-parking/display-name";
import type {
  ShuttleParkingOperation,
  ShuttleParkingResult,
} from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingState } from "@/games/shuttle-parking/puzzle/rules";
import { ShuttleParkingScene } from "@/games/shuttle-parking/ui/board/ShuttleParkingScene";
import { ShuttleParkingResultScreen } from "@/games/shuttle-parking/ui/result/ShuttleParkingResultScreen";
import { ShuttleParkingGround } from "@/games/shuttle-parking/ui/ShuttleParkingGround";
import { ShuttleParkingHowToPlayDialog } from "@/games/shuttle-parking/ui/ShuttleParkingHowToPlayDialog";
import { ShuttleParkingStuckNotice } from "@/games/shuttle-parking/ui/ShuttleParkingStuckNotice";
import { ShuttleParkingTutorial } from "@/games/shuttle-parking/ui/ShuttleParkingTutorial";
import { useShuttleParkingSoundEffects } from "@/games/shuttle-parking/ui/use-shuttle-parking-sound-effects";

type ShuttleParkingPlayProps = GamePlayScreenProps<
  ShuttleParkingDifficulty,
  ShuttleParkingResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    problem: ShuttleParkingProblem;
    state: ShuttleParkingState;
    operation: ShuttleParkingOperation | null;
    isStuck: boolean;
    undoCount: number;
    /** 詰んだとき、罠に入る前の盤面まで戻せるか。 */
    canRewindBeforeTrap: boolean;
    onExitCar: (carId: ShuttleParkingCarId) => void;
    onRewindBeforeTrap: () => void;
  };

export function ShuttleParkingPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  problem,
  state,
  operation,
  isStuck,
  undoCount,
  canRewindBeforeTrap,
  canUndo,
  canRestart,
  onExitCar,
  onRewindBeforeTrap,
  onUndo,
  onRestart,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenTutorial,
  onClearAnimationComplete,
  onOpenDiagnostics,
  renderSettingsDialog,
}: ShuttleParkingPlayProps) {
  useShuttleParkingSoundEffects(operation, progress);
  const mainRef = useRef<HTMLElement>(null);

  // 詰みの知らせは戻すと消えるので、押した後のフォーカスを待機枠の行の待ったへ移す。押せなければ盤面の最初の車へ。
  function undoFromStuckNotice() {
    onUndo();
    focusAfterStuckNotice();
  }

  function rewindFromStuckNotice() {
    onRewindBeforeTrap();
    focusAfterStuckNotice();
  }

  function focusAfterStuckNotice() {
    requestAnimationFrame(() => {
      const main = mainRef.current;
      const target =
        main?.querySelector<HTMLButtonElement>(
          "[data-undo-area] button:not(:disabled)",
        ) ??
        main?.querySelector<HTMLButtonElement>(
          "button[data-car-id]:not(:disabled)",
        );
      target?.focus();
    });
  }

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={SHUTTLE_PARKING_DISPLAY_NAME}
      background={<ShuttleParkingGround />}
      metrics={[
        { type: "elapsed-time", elapsedMs },
        // 出した車の数。結果の「罠の手 n手目」と同じ数え方で、罠の車を出した直後にこの数が n になる。
        {
          type: "count",
          label: "手数",
          count: problem.lot.cars.length - state.parkedCarIds.length,
        },
        { type: "count", label: PLAY_OPERATION_LABELS.undo, count: undoCount },
      ]}
      canRestart={canRestart}
      onRestart={onRestart}
      onReplay={onReplay}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={onOpenGameHome}
      onBackToAppHome={onBackToAppHome}
      onOpenHowToPlay={onOpenHowToPlay}
      onOpenTutorial={onOpenTutorial}
      onOpenDiagnostics={onOpenDiagnostics}
      renderSettingsDialog={renderSettingsDialog}
      renderHowToPlayDialog={({ open, onClose, onOpenTutorial }) => (
        <ShuttleParkingHowToPlayDialog
          open={open}
          onClose={onClose}
          onOpenTutorial={onOpenTutorial}
        />
      )}
      renderTutorial={({ open, onClose }) => (
        <ShuttleParkingTutorial open={open} onClose={onClose} />
      )}
      renderResultScreen={(clearedResult) => (
        <ShuttleParkingResultScreen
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
      <main
        ref={mainRef}
        className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col overflow-hidden px-4 pt-2 pb-4"
      >
        <ShuttleParkingScene
          lotNoticeSpace="play"
          problem={problem}
          state={state}
          operation={operation}
          interactionDisabled={progress !== "playing"}
          onExitCar={onExitCar}
          leadingAction={
            <span data-undo-area="" className="contents">
              <UndoButton disabled={!canUndo} onUndo={onUndo} />
            </span>
          }
          renderLotNotice={
            isStuck && progress === "playing"
              ? () => (
                  <ShuttleParkingStuckNotice
                    canUndo={canUndo}
                    canRewindBeforeTrap={canRewindBeforeTrap}
                    onUndo={undoFromStuckNotice}
                    onRewindBeforeTrap={rewindFromStuckNotice}
                    onRestart={onRestart}
                  />
                )
              : undefined
          }
          clearing={progress === "clearing"}
          onClearAnimationComplete={onClearAnimationComplete}
        />
      </main>
    </GamePlayFrame>
  );
}
