import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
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
import { NumberSnakeGround } from "@/games/number-snake/ui/NumberSnakeGround";
import { NumberSnakeNumberPad } from "@/games/number-snake/ui/NumberSnakeNumberPad";
import { NumberSnakeStatusAnnouncement } from "@/games/number-snake/ui/NumberSnakePlay/NumberSnakeStatusAnnouncement";
import { NumberSnakeResultScreen } from "@/games/number-snake/ui/result/NumberSnakeResultScreen";
import { NUMBER_SNAKE_CORRECTION_LABEL } from "@/games/number-snake/ui/score-vocabulary";
import { useNumberSnakeSoundEffects } from "@/games/number-snake/ui/use-number-snake-sound-effects";
import { TrialWorldSwitcher } from "@/games/number-snake/ui/world-trial/TrialWorldSwitcher";
import { TrialWorldContext } from "@/games/number-snake/ui/world-trial/trial-world";
import { useTrialWorld } from "@/games/number-snake/ui/world-trial/use-trial-world";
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
  useNumberSnakeSoundEffects(operation, progress, numbers.length);
  const { worldId, world, selectWorld } = useTrialWorld();

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={NUMBER_SNAKE_DISPLAY_NAME}
      background={world ? <world.Page /> : <NumberSnakeGround />}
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
      <TrialWorldContext value={{ world, clearing: progress === "clearing" }}>
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:justify-center lg:gap-6 lg:px-8 lg:pb-4">
          {/* 端のマスから始めるなぞりを、画面端から始まるブラウザの戻る操作に取られないよう、盤面の左右を空ける。 */}
          <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size] lg:aspect-square lg:h-full lg:max-w-224 lg:flex-[0_1_auto] lg:px-0">
            <div className="aspect-square w-[min(100cqw,100cqh,56rem)]">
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
            </div>
          </main>
          <footer className="mx-auto w-full max-w-160 shrink-0 px-4 pb-2 lg:mx-0 lg:flex lg:w-65 lg:flex-col lg:justify-center lg:px-0">
            <NumberSnakeNumberPad
              board={board}
              placement="beside-on-wide"
              numbers={numbers}
              selectedNumber={selectedNumber}
              interactionDisabled={interactionDisabled}
              onSelectNumber={onSelectNumber}
            />
            <div className="relative flex h-14 items-center justify-center">
              <TrialWorldSwitcher worldId={worldId} onSelect={selectWorld} />
              <UndoButton disabled={!canUndo} onUndo={onUndo} />
            </div>
          </footer>
        </div>
      </TrialWorldContext>
      <NumberSnakeStatusAnnouncement
        board={board}
        numbers={numbers}
        selectedNumber={selectedNumber}
      />
    </GamePlayFrame>
  );
}
