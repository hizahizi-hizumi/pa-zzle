import { useRef, useState } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import type { WaterSortDifficulty } from "@/games/water-sort/difficulty";
import type {
  WaterSortOperation,
  WaterSortResult,
} from "@/games/water-sort/play/use-water-sort-play";
import type { WaterSortState } from "@/games/water-sort/puzzle/state";
import { useElementSize } from "@/games/water-sort/ui/board/use-element-size";
import { WaterSortBoard } from "@/games/water-sort/ui/board/WaterSortBoard";
import { DeadlockNotice } from "@/games/water-sort/ui/DeadlockNotice";
import { WaterSortResultScreen } from "@/games/water-sort/ui/result/WaterSortResultScreen";
import { useWaterSortSoundEffects } from "@/games/water-sort/ui/use-water-sort-sound-effects";
import { waterSortGameIdentity } from "@/games/water-sort/ui/water-sort-game-identity";
import { cn } from "@/lib/utils";

type WaterSortPlayProps = GamePlayScreenProps<
  WaterSortDifficulty,
  WaterSortResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    state: WaterSortState;
    moveCount: number;
    undoCount: number;
    isDeadlocked: boolean;
    sourceBottleIndex: number | null;
    operation: WaterSortOperation | null;
    onSelectBottle: (bottleIndex: number) => void;
  };

export function WaterSortPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  state,
  moveCount,
  undoCount,
  canUndo,
  isDeadlocked,
  sourceBottleIndex,
  operation,
  onSelectBottle,
  onUndo,
  canRestart,
  onRestart,
  onReplay,
  onStartNewProblem,
  onClearAnimationComplete,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: WaterSortPlayProps) {
  const [hasActivePourAnimation, setHasActivePourAnimation] = useState(false);
  const bottlesRef = useRef<HTMLFieldSetElement>(null);
  const controlsRef = useRef<HTMLElement>(null);
  const bottlesSize = useElementSize(bottlesRef);
  const showDeadlockNotice = isDeadlocked && !hasActivePourAnimation;
  useWaterSortSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={waterSortGameIdentity}
      metrics={[
        { type: "count", label: "手数", count: moveCount },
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
        <WaterSortResultScreen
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
      <main className="flex min-h-0 flex-1 items-center justify-center px-6">
        <WaterSortBoard
          bottlesRef={bottlesRef}
          state={state}
          sourceBottleIndex={sourceBottleIndex}
          operation={operation}
          onSelectBottle={onSelectBottle}
          interactionDisabled={progress !== "playing"}
          onPourAnimationActivityChange={setHasActivePourAnimation}
          cleared={progress === "result"}
          onClearAnimationComplete={onClearAnimationComplete}
          controlsRef={controlsRef}
        />
      </main>
      <footer
        ref={controlsRef}
        className={cn(
          "grid h-[calc(4.5625rem+clamp(0.5rem,100svh-39.5rem,1.6875rem))] shrink-0 px-4",
          showDeadlockNotice
            ? // 知らせの文字が試験管の底に詰まらないよう、試験管の側から空ける。
              "content-start pt-[clamp(0.75rem,100svh-39.5rem,1.0625rem)]"
            : "content-end pb-[clamp(0.5rem,100svh-39.5rem,1.6875rem)]",
          progress === "result" && "opacity-0",
        )}
      >
        {showDeadlockNotice ? (
          <DeadlockNotice
            canUndo={canUndo}
            boardWidthPx={bottlesSize?.width}
            onUndo={onUndo}
            onRestart={onRestart}
          />
        ) : (
          <div className="flex justify-center">
            <UndoButton disabled={!canUndo} onUndo={onUndo} />
          </div>
        )}
      </footer>
    </GamePlayFrame>
  );
}
