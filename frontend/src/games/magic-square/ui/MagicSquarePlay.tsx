import type { CSSProperties } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { MemoButton } from "@/components/MemoButton";
import { UndoButton } from "@/components/UndoButton";
import type { MagicSquareDifficulty } from "@/games/magic-square/difficulty";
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
import { animateMagicSquareClear } from "@/games/magic-square/ui/board/clear-animation";
import { MagicSquareBoard } from "@/games/magic-square/ui/board/MagicSquareBoard";
import { MagicSquareNumberPad } from "@/games/magic-square/ui/MagicSquareNumberPad";
import { magicSquareGameIdentity } from "@/games/magic-square/ui/magic-square-game-identity";
import { findMagicSquareCellRejection } from "@/games/magic-square/ui/magic-square-rejection";
import { MagicSquareResultScreen } from "@/games/magic-square/ui/result/MagicSquareResultScreen";
import { useMagicSquareSoundEffects } from "@/games/magic-square/ui/use-magic-square-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

type MagicSquarePlayProps = GamePlayScreenProps<
  MagicSquareDifficulty,
  MagicSquareResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    givens: MagicSquareBoardCells;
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
  onOpenDiagnostics,
  renderSettingsDialog,
}: MagicSquarePlayProps) {
  const playing = progress === "playing";
  const boardUnits = getMagicSquareFrameUnits(board.size);
  const rejection = findMagicSquareCellRejection(operation);
  useMagicSquareSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={magicSquareGameIdentity}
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
      onOpenDiagnostics={onOpenDiagnostics}
      renderSettingsDialog={renderSettingsDialog}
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
      <div
        className="flex min-h-0 flex-1 flex-col px-6 pb-1 max-sm:-mt-3 max-sm:pb-play-controls lg:landscape:flex-row lg:landscape:items-center lg:landscape:justify-center lg:landscape:gap-8 lg:landscape:px-8 lg:landscape:pb-6"
        style={
          {
            "--board-aspect-ratio": `${boardUnits.columns} / ${boardUnits.rows}`,
          } as CSSProperties
        }
      >
        {/* 高さが足りないときは、盤面より先に、盤面の上の間を縮める。 */}
        <div className="shrink-9999 basis-3.75 max-sm:hidden lg:landscape:hidden" />
        <BoardClearAnimation
          active={progress === "clearing"}
          cleared={!playing}
          onComplete={onClearAnimationComplete}
          animate={animateMagicSquareClear}
        >
          <main className="aspect-(--board-aspect-ratio) min-h-0 w-full max-sm:my-auto lg:landscape:h-full lg:landscape:w-auto lg:landscape:min-w-0">
            <MagicSquareBoard
              givens={givens}
              board={board}
              memos={board.memos}
              lineEvaluations={lineEvaluations}
              selectedCellIndex={selectedCellIndex}
              interactionDisabled={!playing}
              rejection={rejection}
              onSelectCell={onSelectCell}
            />
          </main>
          <footer
            data-clear="vanish"
            inert={!playing}
            className={cn(
              "group-data-cleared/clear:opacity-0",
              "max-w-152 shrink-0 self-center lg:landscape:self-auto",
              // 4×4 では、盤面の左右に置く合計の端までの幅に揃える。数が多い盤面では、数のキーが細くならないよう、盤面の左右の余白まで広げる。
              board.size > 4 ? "w-[calc(100%+2rem)]" : "w-full",
              "lg:landscape:w-auto",
            )}
          >
            <MagicSquareNumberPad
              besideBoardOnWideScreen
              size={board.size}
              valueStates={valueStates}
              canEnterValue={selectedCellIndex !== null}
              onEnterValue={onEnterValue}
              undoButton={
                <UndoButton
                  // 解き終えてからは、消え切るまで、押せたときの見た目のまま薄くする。
                  disabled={playing && !canUndo}
                  onUndo={onUndo}
                />
              }
              memoToggle={
                <MemoButton
                  active={inputMode === "memo"}
                  onToggle={onToggleMemoInput}
                />
              }
            />
          </footer>
        </BoardClearAnimation>
      </div>
    </GamePlayFrame>
  );
}
