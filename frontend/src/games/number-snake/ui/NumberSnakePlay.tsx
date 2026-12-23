import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import type { NumberSnakeResult } from "@/games/number-snake/play/use-number-snake-play";
import type {
  NumberSnakeBoard as NumberSnakeBoardState,
  NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { NumberSnakeClearAnimation } from "@/games/number-snake/ui/board/clear/NumberSnakeClearAnimation";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import { NumberSnakeGround } from "@/games/number-snake/ui/NumberSnakeGround";
import { NumberSnakeNumberPad } from "@/games/number-snake/ui/NumberSnakeNumberPad";
import { NumberSnakeResultScreen } from "@/games/number-snake/ui/result/NumberSnakeResultScreen";
import { NUMBER_SNAKE_WITHDRAWAL_LABEL } from "@/games/number-snake/ui/score-vocabulary";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

type NumberSnakePlayProps = GamePlayScreenProps<
  NumberSnakeDifficulty,
  NumberSnakeResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: NumberSnakeBoardState;
    numbers: NumberSnakeNumbers;
    selectedNumber: number | null;
    withdrawalCount: number;
    onPressCell: (cellIndex: number) => void;
    onSelectNumber: (number: number) => void;
  };

export function NumberSnakePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  numbers,
  selectedNumber,
  withdrawalCount,
  canUndo,
  onPressCell,
  onSelectNumber,
  onUndo,
  canRestart,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: NumberSnakePlayProps) {
  const interactionDisabled = progress !== "playing";

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={NUMBER_SNAKE_DISPLAY_NAME}
      background={<NumberSnakeGround />}
      metrics={[
        {
          type: "count",
          label: NUMBER_SNAKE_WITHDRAWAL_LABEL,
          count: withdrawalCount,
        },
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
        <NumberSnakeResultScreen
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
      {/* 画面端から始まるなぞりはブラウザの戻る操作に取られるので、盤面の左右に余白を残す。 */}
      <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size]">
        <div className="aspect-square w-[min(100cqw,100cqh,40rem)]">
          <NumberSnakeClearAnimation
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
          >
            <NumberSnakeBoard
              board={board}
              numbers={numbers}
              interactionDisabled={interactionDisabled}
              onPressCell={onPressCell}
            />
          </NumberSnakeClearAnimation>
        </div>
      </main>
      <footer className="mx-auto w-full max-w-160 shrink-0 pb-2">
        <NumberSnakeNumberPad
          numbers={numbers}
          selectedNumber={selectedNumber}
          interactionDisabled={interactionDisabled}
          onSelectNumber={onSelectNumber}
        />
        <div className="flex h-14 items-center justify-center">
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </div>
      </footer>
    </GamePlayFrame>
  );
}
