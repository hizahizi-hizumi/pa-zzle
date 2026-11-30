import type { CSSProperties } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { MagicSquareDifficulty } from "@/games/magic-square/difficulty";
import { MAGIC_SQUARE_DISPLAY_NAME } from "@/games/magic-square/display-name";
import type {
  MagicSquareOperation,
  MagicSquareResult,
} from "@/games/magic-square/play/use-magic-square-play";
import type { MagicSquareBoard as MagicSquareBoardCells } from "@/games/magic-square/puzzle/board";
import type {
  MagicSquareLineEvaluation,
  MagicSquareValueState,
} from "@/games/magic-square/puzzle/rules";
import type { MagicSquareState } from "@/games/magic-square/puzzle/state";
import type { MagicSquareInputMode } from "@/games/magic-square/session/session";
import { getMagicSquareFrameUnits } from "@/games/magic-square/ui/board/board-layout";
import { MagicSquareBoard } from "@/games/magic-square/ui/board/MagicSquareBoard";
import { MagicSquareGround } from "@/games/magic-square/ui/MagicSquareGround";
import { MagicSquareHowToPlayDialog } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog";
import { MagicSquareMemoToggle } from "@/games/magic-square/ui/MagicSquareMemoToggle";
import { MagicSquareNumberPad } from "@/games/magic-square/ui/MagicSquareNumberPad";
import { MagicSquareTutorial } from "@/games/magic-square/ui/MagicSquareTutorial";
import { splitMagicSquareRejection } from "@/games/magic-square/ui/magic-square-rejection";
import { MagicSquareResultScreen } from "@/games/magic-square/ui/result/MagicSquareResultScreen";
import { useMagicSquareSoundEffects } from "@/games/magic-square/ui/use-magic-square-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

type MagicSquarePlayProps = GamePlayScreenProps<
  MagicSquareDifficulty,
  MagicSquareResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    givens: MagicSquareBoardCells;
    /** 最初から置いてある数を含む今の盤面と、マスごとのメモ。 */
    board: MagicSquareState;
    selectedCellIndex: number | null;
    lineEvaluations: readonly MagicSquareLineEvaluation[];
    inputMode: MagicSquareInputMode;
    valueStates: readonly MagicSquareValueState[];
    correctionCount: number;
    operation: MagicSquareOperation | null;
    onSelectCell: (cellIndex: number) => void;
    onEnterValue: (value: number) => void;
    onToggleMemoInput: () => void;
  };

export function MagicSquarePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  givens,
  board,
  selectedCellIndex,
  lineEvaluations,
  inputMode,
  valueStates,
  correctionCount,
  operation,
  onSelectCell,
  onEnterValue,
  onToggleMemoInput,
  canUndo,
  onUndo,
  canRestart,
  onRestart,
  onReplay,
  onStartNewProblem,
  onClearAnimationComplete,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenTutorial,
  onOpenDiagnostics,
  renderSettingsDialog,
}: MagicSquarePlayProps) {
  const playing = progress === "playing";
  const boardUnits = getMagicSquareFrameUnits(board.size);
  const rejection = splitMagicSquareRejection(operation);
  useMagicSquareSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={MAGIC_SQUARE_DISPLAY_NAME}
      background={<MagicSquareGround />}
      metrics={[
        { type: "count", label: "置き直し", count: correctionCount },
        { type: "elapsed-time", elapsedMs },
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
        <MagicSquareHowToPlayDialog
          open={open}
          onClose={onClose}
          onOpenTutorial={onOpenTutorial}
        />
      )}
      renderTutorial={({ open, onClose }) => (
        <MagicSquareTutorial open={open} onClose={onClose} />
      )}
      renderResultScreen={(clearedResult) => (
        <MagicSquareResultScreen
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
      {/* 横に余裕のある広い画面では、数の欄を盤面の横に置き、盤面に画面の高さを渡す。盤面の置き場所を盤面の縦横の比にし、
          盤面と数の欄の組を画面の中央に置く。 */}
      <div
        className="flex min-h-0 flex-1 flex-col lg:landscape:flex-row lg:landscape:items-center lg:landscape:justify-center lg:landscape:gap-8 lg:landscape:px-8 lg:landscape:pb-6"
        style={
          {
            "--board-aspect-ratio": `${boardUnits.columns} / ${boardUnits.rows}`,
          } as CSSProperties
        }
      >
        <main className="flex min-h-0 flex-1 px-2 py-2 lg:landscape:aspect-(--board-aspect-ratio) lg:landscape:h-full lg:landscape:min-w-0 lg:landscape:flex-[0_1_auto] lg:landscape:p-0">
          <MagicSquareBoard
            givens={givens}
            board={board}
            memos={board.memos}
            lineEvaluations={lineEvaluations}
            selectedCellIndex={selectedCellIndex}
            interactionDisabled={!playing}
            clearing={progress === "clearing"}
            rejection={rejection.cell}
            onSelectCell={onSelectCell}
            onClearAnimationComplete={onClearAnimationComplete}
          />
        </main>
        <footer className="mx-auto w-full max-w-xl shrink-0 px-2 pb-2 lg:landscape:mx-0 lg:landscape:w-auto lg:landscape:p-0">
          <MagicSquareNumberPad
            size={board.size}
            besideBoardOnWideScreen
            valueStates={valueStates}
            memoInput={inputMode === "memo"}
            interactionDisabled={!playing}
            rejection={rejection.value}
            onEnterValue={onEnterValue}
            // 待ったは確認なしで直前の操作を取り消し、外れた置いた数は置き直しに数えるので、右端に置き、数の札との間にメモの切り替えを挟む。
            trailingActions={[
              <MagicSquareMemoToggle
                key="memo"
                active={inputMode === "memo"}
                disabled={!playing}
                onToggle={onToggleMemoInput}
              />,
              <UndoButton key="undo" disabled={!canUndo} onUndo={onUndo} />,
            ]}
          />
        </footer>
      </div>
    </GamePlayFrame>
  );
}
