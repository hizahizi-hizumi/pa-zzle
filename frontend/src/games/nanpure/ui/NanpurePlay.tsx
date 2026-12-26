import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { NanpureDifficulty } from "@/games/nanpure/difficulty";
import { NANPURE_DISPLAY_NAME } from "@/games/nanpure/display-name";
import type {
  NanpureOperation,
  NanpureResult,
} from "@/games/nanpure/play/use-nanpure-play";
import type {
  NanpureBoard as NanpureBoardState,
  NanpureDigit,
} from "@/games/nanpure/puzzle/board";
import type { NanpureNotes } from "@/games/nanpure/session/session";
import { NanpureClearAnimation } from "@/games/nanpure/ui/board/clear/NanpureClearAnimation";
import { NanpureBoard } from "@/games/nanpure/ui/board/NanpureBoard";
import { NanpureGround } from "@/games/nanpure/ui/NanpureGround";
import { NanpureInputPanel } from "@/games/nanpure/ui/NanpurePlay/NanpureInputPanel";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";
import { NanpureResultScreen } from "@/games/nanpure/ui/result/NanpureResultScreen";
import { useNanpureSoundEffects } from "@/games/nanpure/ui/use-nanpure-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type NanpurePlayProps = GamePlayScreenProps<NanpureDifficulty, NanpureResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    clues: NanpureBoardState;
    board: NanpureBoardState;
    notes: NanpureNotes;
    selectedCellIndex: number | null;
    conflictCellIndices: readonly number[];
    mistakeCellIndices: readonly number[];
    completedDigits: readonly NanpureDigit[];
    notesMode: boolean;
    operation: NanpureOperation | null;
    mistakeCount: number;
    undoCount: number;
    onSelectCell: (cellIndex: number) => void;
    onInputDigit: (digit: NanpureDigit) => void;
    onErase: () => void;
    onToggleNotesMode: () => void;
  };

export function NanpurePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  clues,
  board,
  notes,
  selectedCellIndex,
  conflictCellIndices,
  mistakeCellIndices,
  completedDigits,
  notesMode,
  operation,
  mistakeCount,
  undoCount,
  canUndo,
  onSelectCell,
  onInputDigit,
  onErase,
  onToggleNotesMode,
  onUndo,
  canRestart,
  onRestart,
  onReplay,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onClearAnimationComplete,
  onOpenDiagnostics,
  renderSettingsDialog,
}: NanpurePlayProps) {
  useNanpureSoundEffects(operation, progress);

  const interactionEnabled = progress === "playing";
  const selectedIsEditable =
    selectedCellIndex !== null && clues[selectedCellIndex] === null;
  const selectedHasAnswer =
    selectedCellIndex !== null && board[selectedCellIndex] !== null;
  const selectedHasNotes =
    selectedCellIndex !== null && (notes[selectedCellIndex]?.length ?? 0) > 0;

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={NANPURE_DISPLAY_NAME}
      background={<NanpureGround />}
      groundDesign={nanpureGroundDesign}
      metrics={[
        { type: "count", label: "ミス", count: mistakeCount },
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
        <NanpureResultScreen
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
      {/* 入力の並びを盤面のすぐ下に保つため、余った高さを占めず、足りない分だけ縮む。 */}
      <main className="mt-1 flex min-h-0 shrink basis-[min(96vw,38rem)] justify-center px-2 [container-type:size] sm:mt-3 sm:px-6">
        <div className="w-[100cqh] shrink-0">
          <NanpureClearAnimation
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
          >
            <NanpureBoard
              board={board}
              clues={clues}
              notes={notes}
              selectedCellIndex={selectedCellIndex}
              conflictCellIndices={conflictCellIndices}
              mistakeCellIndices={mistakeCellIndices}
              interactionDisabled={!interactionEnabled}
              onSelectCell={onSelectCell}
            />
          </NanpureClearAnimation>
        </div>
      </main>

      <NanpureInputPanel
        notesMode={notesMode}
        interactionEnabled={interactionEnabled}
        selectedIsEditable={selectedIsEditable}
        selectedHasAnswer={selectedHasAnswer}
        selectedHasNotes={selectedHasNotes}
        completedDigits={completedDigits}
        canUndo={canUndo}
        onUndo={onUndo}
        onErase={onErase}
        onToggleNotesMode={onToggleNotesMode}
        onInputDigit={onInputDigit}
      />
    </GamePlayFrame>
  );
}
