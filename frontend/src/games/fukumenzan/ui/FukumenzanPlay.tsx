import { useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { PlayToolButton } from "@/components/PlayToolButton";
import { UndoButton } from "@/components/UndoButton";
import type { FukumenzanDifficulty } from "@/games/fukumenzan/difficulty";
import { FUKUMENZAN_DISPLAY_NAME } from "@/games/fukumenzan/display-name";
import type {
  FukumenzanOperation,
  FukumenzanSelection,
} from "@/games/fukumenzan/play/fukumenzan-play-state";
import type { FukumenzanResult } from "@/games/fukumenzan/play/use-fukumenzan-play";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import type {
  FukumenzanDigit,
  FukumenzanPuzzleState,
} from "@/games/fukumenzan/puzzle/state";
import { getFukumenzanBoardSize } from "@/games/fukumenzan/ui/board/equation-grid";
import { FukumenzanCardRow } from "@/games/fukumenzan/ui/board/FukumenzanCardRow";
import { FukumenzanDraggedCard } from "@/games/fukumenzan/ui/board/FukumenzanDraggedCard";
import { FukumenzanEquationBoard } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard";
import {
  fukumenzanSelectionKeeperAttributes,
  useFukumenzanInput,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { FukumenzanGround } from "@/games/fukumenzan/ui/FukumenzanGround";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";
import { FUKUMENZAN_INPUT_LABELS } from "@/games/fukumenzan/ui/input-labels";
import { FukumenzanResultScreen } from "@/games/fukumenzan/ui/result/FukumenzanResultScreen";
import { useFukumenzanSoundEffects } from "@/games/fukumenzan/ui/use-fukumenzan-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type FukumenzanPlayProps = GamePlayScreenProps<
  FukumenzanDifficulty,
  FukumenzanResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    problem: FukumenzanProblem;
    letters: readonly string[];
    puzzleState: FukumenzanPuzzleState;
    leadingZeroLetters: readonly number[];
    miscalculatedColumns: readonly number[];
    undoCount: number;
    operation: FukumenzanOperation | null;
    notesMode: boolean;
    selection: FukumenzanSelection;
    onSelectionChange: (selection: FukumenzanSelection) => void;
    onPlaceDigit: (letter: number, digit: FukumenzanDigit) => void;
    onReturnDigit: (letter: number) => void;
    onToggleCandidate: (letter: number, digit: FukumenzanDigit) => void;
    onToggleNotesMode: () => void;
  };

export function FukumenzanPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  problem,
  letters,
  puzzleState,
  leadingZeroLetters,
  miscalculatedColumns,
  undoCount,
  operation,
  notesMode,
  selection,
  onSelectionChange,
  canUndo,
  canRestart,
  onPlaceDigit,
  onReturnDigit,
  onToggleCandidate,
  onToggleNotesMode,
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
}: FukumenzanPlayProps) {
  const interactionDisabled = progress !== "playing";
  useFukumenzanSoundEffects(operation, progress, problem.result.length);
  const boardSize = getFukumenzanBoardSize(problem, INPUT_HEIGHT);
  const playAreaRef = useRef<HTMLElement>(null);
  const playBodyRef = useRef<HTMLDivElement>(null);
  const input = useFukumenzanInput({
    puzzleState,
    interactionDisabled,
    notesMode,
    selection,
    onSelectionChange,
    onPlaceDigit,
    onReturnDigit,
    onToggleCandidate,
    releaseAreaRef: playBodyRef,
    keyboardAreaRef: playAreaRef,
  });

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={FUKUMENZAN_DISPLAY_NAME}
      background={<FukumenzanGround />}
      groundDesign={fukumenzanGroundDesign}
      metrics={[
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
        <FukumenzanResultScreen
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
      <div
        ref={playBodyRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-5 max-sm:-mt-5 max-sm:pb-play-controls [container-type:size]"
      >
        <div
          className="mx-auto flex min-h-full flex-col justify-center"
          style={{ width: boardSize.width }}
        >
          <main className="max-sm:my-auto" style={{ height: boardSize.height }}>
            <FukumenzanEquationBoard
              problem={problem}
              letters={letters}
              puzzleState={puzzleState}
              leadingZeroLetters={leadingZeroLetters}
              miscalculatedColumns={miscalculatedColumns}
              selection={input.selection}
              drag={input.drag}
              clearing={progress === "clearing"}
              interactionDisabled={interactionDisabled}
              getLetterHandlers={input.getLetterHandlers}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </main>
          <footer className="grid gap-play-groups sm:pt-4.5">
            <FukumenzanCardRow
              letters={letters}
              puzzleState={puzzleState}
              selection={input.selection}
              drag={input.drag}
              interactionDisabled={interactionDisabled}
              notesMode={notesMode}
              getCardHandlers={input.getCardHandlers}
              getEmptySlotHandlers={input.getEmptySlotHandlers}
            />
            <div className="flex items-center justify-between">
              <UndoButton
                disabled={interactionDisabled || !canUndo}
                onUndo={onUndo}
              />
              <div className="w-2/5" {...fukumenzanSelectionKeeperAttributes}>
                <PlayToolButton
                  active={notesMode}
                  disabled={interactionDisabled}
                  onClick={onToggleNotesMode}
                >
                  {FUKUMENZAN_INPUT_LABELS.notes}
                </PlayToolButton>
              </div>
            </div>
          </footer>
        </div>
      </div>
      {input.drag && <FukumenzanDraggedCard drag={input.drag} />}
    </GamePlayFrame>
  );
}

/** 札の並びと、待った・メモの段と、その上のすき間を合わせた高さ。 */
const INPUT_HEIGHT = "11.5rem";
