import { GamePlayFrame } from "@/components/GamePlayFrame";
import { playClearAwayClassName } from "@/components/play-part-styles";
import { UndoButton } from "@/components/UndoButton";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import type {
  NumberSnakeOperation,
  NumberSnakeResult,
} from "@/games/number-snake/play/use-number-snake-play";
import type {
  NumberSnakeBoard as NumberSnakeBoardState,
  NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { NumberSnakeClearAnimation } from "@/games/number-snake/ui/board/clear/NumberSnakeClearAnimation";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import { NumberSnakeNumberPad } from "@/games/number-snake/ui/NumberSnakeNumberPad";
import { NumberSnakeStatusAnnouncement } from "@/games/number-snake/ui/NumberSnakePlay/NumberSnakeStatusAnnouncement";
import { numberSnakeGameIdentity } from "@/games/number-snake/ui/number-snake-game-identity";
import { NumberSnakeResultScreen } from "@/games/number-snake/ui/result/NumberSnakeResultScreen";
import { NUMBER_SNAKE_CORRECTION_LABEL } from "@/games/number-snake/ui/score-vocabulary";
import { useNumberSnakeSoundEffects } from "@/games/number-snake/ui/use-number-snake-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

type NumberSnakePlayProps = GamePlayScreenProps<
  NumberSnakeDifficulty,
  NumberSnakeResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: NumberSnakeBoardState;
    numbers: NumberSnakeNumbers;
    selectedNumber: number | null;
    correctionCount: number;
    traceBlockedByNumber: number | null;
    operation: NumberSnakeOperation | null;
    onPressCell: (cellIndex: number) => void;
    onBeginTrace: (cellIndices: readonly number[]) => void;
    onExtendTrace: (cellIndices: readonly number[]) => void;
    onEndTrace: () => void;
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
  correctionCount,
  traceBlockedByNumber,
  operation,
  canUndo,
  onPressCell,
  onBeginTrace,
  onExtendTrace,
  onEndTrace,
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
  useNumberSnakeSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={numberSnakeGameIdentity}
      metrics={[
        {
          type: "count",
          label: NUMBER_SNAKE_CORRECTION_LABEL,
          count: correctionCount,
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
      <div className="min-h-0 flex-1 max-sm:-mt-5 [container-type:size]">
        {/* 盤面を、見出しと数字の欄の間のまん中に置く。 */}
        <div className="grid h-full grid-cols-1 grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_auto] justify-items-center lg:grid-cols-[auto_auto] lg:grid-rows-[minmax(0,1fr)_auto_auto_minmax(0,1fr)] lg:justify-center lg:gap-x-6">
          {/* 端のマスから始めるなぞりを、画面端から始まるブラウザの戻る操作に取られないよう、盤面の左右を空ける。 */}
          <main className="row-start-2 aspect-square w-[min(100cqw-2rem,100cqh-10rem,56rem)] lg:row-span-full lg:w-[min(100cqw-21.75rem,100cqh-1.5rem,56rem)] lg:self-center">
            <NumberSnakeClearAnimation
              active={progress === "clearing"}
              onComplete={onClearAnimationComplete}
            >
              <NumberSnakeBoard
                board={board}
                numbers={numbers}
                selectedNumber={selectedNumber}
                blockingNumber={traceBlockedByNumber}
                interactionDisabled={interactionDisabled}
                onPressCell={(cellIndex) => onPressCell(cellIndex)}
                trace={{
                  onBegin: onBeginTrace,
                  onExtend: onExtendTrace,
                  onEnd: onEndTrace,
                }}
              />
            </NumberSnakeClearAnimation>
          </main>
          <div className="row-start-4 w-full lg:col-start-2 lg:row-start-2 lg:w-65">
            <NumberSnakeNumberPad
              board={board}
              placement="beside-on-wide"
              numbers={numbers}
              selectedNumber={selectedNumber}
              interactionDisabled={interactionDisabled}
              onSelectNumber={onSelectNumber}
            />
          </div>
          <footer
            className={cn(
              "row-start-5 flex items-center pt-play-groups pb-play-controls lg:col-start-2 lg:row-start-3 lg:h-14 lg:py-0",
              progress === "clearing" && playClearAwayClassName,
            )}
          >
            <UndoButton disabled={!canUndo} onUndo={onUndo} />
          </footer>
        </div>
      </div>
      <NumberSnakeStatusAnnouncement
        board={board}
        numbers={numbers}
        selectedNumber={selectedNumber}
      />
    </GamePlayFrame>
  );
}
