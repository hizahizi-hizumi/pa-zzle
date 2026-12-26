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
import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";
import { NumberSnakeResultScreen } from "@/games/number-snake/ui/result/NumberSnakeResultScreen";
import { NUMBER_SNAKE_CORRECTION_LABEL } from "@/games/number-snake/ui/score-vocabulary";
import { useNumberSnakeSoundEffects } from "@/games/number-snake/ui/use-number-snake-sound-effects";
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

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={NUMBER_SNAKE_DISPLAY_NAME}
      background={<NumberSnakeGround />}
      groundDesign={numberSnakeGroundDesign}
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
      <div className="min-h-0 flex-1 [--number-snake-undo-height:clamp(3.5rem,100svh-35.125rem,6.0625rem)] [container-type:size]">
        {/* 盤面と数字の欄をひとまとまりにして、見出しと待ったの間のまん中に置く。 */}
        <div className="grid h-full grid-cols-1 grid-rows-[minmax(0,1fr)_auto_auto_minmax(0,1fr)_var(--number-snake-undo-height)] justify-items-center lg:grid-cols-[auto_auto] lg:grid-rows-[minmax(0,1fr)_auto_auto_minmax(0,1fr)] lg:justify-center lg:gap-x-6">
          {/* 端のマスから始めるなぞりを、画面端から始まるブラウザの戻る操作に取られないよう、盤面の左右を空ける。 */}
          <main className="row-start-2 aspect-square w-[min(100cqw-2rem,100cqh-4.75rem-var(--number-snake-undo-height),56rem)] lg:row-span-full lg:w-[min(100cqw-21.75rem,100cqh-1.5rem,56rem)] lg:self-center">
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
          <div className="row-start-3 mt-5 w-full lg:col-start-2 lg:row-start-2 lg:mt-0 lg:w-65">
            <NumberSnakeNumberPad
              board={board}
              placement="beside-on-wide"
              numbers={numbers}
              selectedNumber={selectedNumber}
              interactionDisabled={interactionDisabled}
              onSelectNumber={onSelectNumber}
            />
          </div>
          <footer className="row-start-5 flex items-center pb-1.25 lg:col-start-2 lg:row-start-3 lg:h-14 lg:pb-0">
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
