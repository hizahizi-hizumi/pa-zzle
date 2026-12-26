import { Pencil, Undo2 } from "lucide-react";
import { useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { PlayActionButton } from "@/components/PlayActionButton";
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
import { FukumenzanCardRow } from "@/games/fukumenzan/ui/board/FukumenzanCardRow";
import { FukumenzanDraggedCard } from "@/games/fukumenzan/ui/board/FukumenzanDraggedCard";
import { FukumenzanEquationBoard } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard";
import {
  fukumenzanSelectionKeeperAttributes,
  useFukumenzanInput,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { FukumenzanGround } from "@/games/fukumenzan/ui/FukumenzanGround";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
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
      {}
      <div
        ref={playBodyRef}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
      >
        {}
        <main
          className="flex flex-1 items-center justify-center px-4 py-4 [container-type:size]"
          style={{ minHeight: getEquationAreaMinHeight(problem) }}
        >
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
        <footer className="mx-auto grid w-full max-w-sm shrink-0 gap-2 px-3 pb-2 sm:max-w-3xl">
          {}
          <div className="mx-auto grid w-full max-w-sm grid-cols-2">
            <PlayActionButton
              onGround
              icon={<Undo2 />}
              label={PLAY_OPERATION_LABELS.undo}
              onClick={onUndo}
              disabled={interactionDisabled || !canUndo}
            />
            <div className="grid" {...fukumenzanSelectionKeeperAttributes}>
              <PlayActionButton
                icon={<Pencil />}
                tone={fukumenzanToneClassNames.notesToggle}
                label={FUKUMENZAN_INPUT_LABELS.notes}
                active={notesMode}
                onClick={onToggleNotesMode}
                disabled={interactionDisabled}
              />
            </div>
          </div>
          <FukumenzanCardRow
            puzzleState={puzzleState}
            selection={input.selection}
            drag={input.drag}
            interactionDisabled={interactionDisabled}
            notesMode={notesMode}
            getCardHandlers={input.getCardHandlers}
            getEmptySlotHandlers={input.getEmptySlotHandlers}
          />
        </footer>
      </div>
      {input.drag && <FukumenzanDraggedCard drag={input.drag} />}
    </GamePlayFrame>
  );
}

const MIN_TILE_SIZE = "1.5rem";

function getEquationAreaMinHeight({ addends }: FukumenzanProblem): string {
  return `calc(${addends.length + 1} * ${MIN_TILE_SIZE} + 3rem)`;
}
