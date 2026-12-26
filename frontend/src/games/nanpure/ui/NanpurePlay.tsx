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
  const selectedAnswer =
    selectedCellIndex === null ? null : (board[selectedCellIndex] ?? null);
  const selectedNotes =
    selectedCellIndex === null ? [] : (notes[selectedCellIndex] ?? []);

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
      <div className="min-h-0 flex-1 px-2 pb-3 sm:px-6 max-sm:-mt-5 max-sm:pb-play-controls [container-type:size]">
        {/* 高さの足りない画面でも盤面と入力の両方が収まるよう、入力の高さを除いた残りで盤面の大きさを決める。
            入力の高さは、上の余白 1.125rem・数字 3.875rem・間 0.75rem・操作 3rem に、端数を足して丸めた値。 */}
        <div className="mx-auto flex flex-col max-sm:h-full sm:mt-[min(--spacing(5),calc(100cqh-var(--nanpure-input-height)-var(--nanpure-board-size)))] w-(--nanpure-board-size) [--nanpure-board-size:min(100cqw,38rem,calc(100cqh-var(--nanpure-input-height)))] [--nanpure-input-height:9rem]">
          <main className="max-sm:my-auto">
            <NanpureClearAnimation
              active={progress === "clearing"}
              onComplete={onClearAnimationComplete}
            >
              <NanpureBoard
                board={board}
                clues={clues}
                notes={notes}
                selectedCellIndex={
                  progress === "playing" ? selectedCellIndex : null
                }
                conflictCellIndices={conflictCellIndices}
                mistakeCellIndices={mistakeCellIndices}
                interactionDisabled={!interactionEnabled}
                onSelectCell={onSelectCell}
              />
            </NanpureClearAnimation>
          </main>
          <NanpureInputPanel
            notesMode={notesMode}
            interactionEnabled={interactionEnabled}
            selectedIsEditable={selectedIsEditable}
            selectedAnswer={selectedIsEditable ? selectedAnswer : null}
            selectedNotes={selectedNotes}
            completedDigits={completedDigits}
            canUndo={canUndo}
            onUndo={onUndo}
            onErase={onErase}
            onToggleNotesMode={onToggleNotesMode}
            onInputDigit={onInputDigit}
          />
        </div>
      </div>
    </GamePlayFrame>
  );
}
