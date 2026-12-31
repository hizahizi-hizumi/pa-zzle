import { useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { ParkingJamDifficulty } from "@/games/parking-jam/difficulty";
import type {
  ParkingJamOperation,
  ParkingJamResult,
} from "@/games/parking-jam/play/use-parking-jam-play";
import type {
  ParkingJamBoard as ParkingJamBoardDefinition,
  ParkingJamDirection,
  ParkingJamState,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import { ParkingJamBoard } from "@/games/parking-jam/ui/board/ParkingJamBoard";
import { parkingJamGameIdentity } from "@/games/parking-jam/ui/parking-jam-game-identity";
import { ParkingJamResultScreen } from "@/games/parking-jam/ui/result/ParkingJamResultScreen";
import { useParkingJamSoundEffects } from "@/games/parking-jam/ui/use-parking-jam-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import { cn } from "@/lib/utils";

type ParkingJamPlayProps = GamePlayScreenProps<
  ParkingJamDifficulty,
  ParkingJamResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: ParkingJamBoardDefinition;
    state: ParkingJamState;
    selectedVehicleId: ParkingJamVehicleId | null;
    operation: ParkingJamOperation | null;
    failedMoveCount: number;
    undoCount: number;
    onSelectVehicle: (vehicleId: ParkingJamVehicleId) => void;
    onMove: (
      vehicleId: ParkingJamVehicleId,
      direction: ParkingJamDirection,
    ) => void;
  };

export function ParkingJamPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  state,
  selectedVehicleId,
  operation,
  failedMoveCount,
  undoCount,
  canUndo,
  canRestart,
  onSelectVehicle,
  onMove,
  onUndo,
  onRestart,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onClearAnimationComplete,
  onOpenDiagnostics,
  renderSettingsDialog,
}: ParkingJamPlayProps) {
  useParkingJamSoundEffects(operation, progress);

  const controlsRef = useRef<HTMLElement>(null);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={parkingJamGameIdentity}
      metrics={[
        { type: "count", label: "ミス", count: failedMoveCount },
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
        <ParkingJamResultScreen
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
      <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-3.75 py-2 sm:px-6">
        <ParkingJamBoard
          board={board}
          state={state}
          selectedVehicleId={selectedVehicleId}
          operation={operation}
          interactionDisabled={progress !== "playing"}
          clearing={progress === "clearing"}
          onSelectVehicle={onSelectVehicle}
          onMove={onMove}
          onClearAnimationComplete={onClearAnimationComplete}
          controlsRef={controlsRef}
        />
      </main>
      <footer
        ref={controlsRef}
        className={cn(
          "flex shrink-0 justify-center px-4 pt-5.5 pb-play-controls",
          progress !== "playing" && "opacity-0",
        )}
      >
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}
