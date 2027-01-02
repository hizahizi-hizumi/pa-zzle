import { Eraser } from "lucide-react";
import { useRef } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { MemoButton } from "@/components/MemoButton";
import { PlayRoundButton } from "@/components/PlayRoundButton";
import { UndoButton } from "@/components/UndoButton";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import type {
  NumberPyramidOperation,
  NumberPyramidResult,
} from "@/games/number-pyramid/play/use-number-pyramid-play";
import type { NumberPyramidBoard as NumberPyramidBoardState } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import type { NumberPyramidViolations } from "@/games/number-pyramid/puzzle/rules";
import type { NumberPyramidMemo } from "@/games/number-pyramid/puzzle/state";
import type { NumberPyramidInputMode } from "@/games/number-pyramid/session/session";
import { NumberPyramidClearAnimation } from "@/games/number-pyramid/ui/board/clear/NumberPyramidClearAnimation";
import { NumberPyramidBoard } from "@/games/number-pyramid/ui/board/NumberPyramidBoard";
import type { NumberPyramidKeyCommand } from "@/games/number-pyramid/ui/keyboard-input";
import { NumberPyramidDigitPad } from "@/games/number-pyramid/ui/NumberPyramidDigitPad";
import { numberPyramidGameIdentity } from "@/games/number-pyramid/ui/number-pyramid-game-identity";
import { NumberPyramidResultScreen } from "@/games/number-pyramid/ui/result/NumberPyramidResultScreen";
import { useNumberPyramidKeyboard } from "@/games/number-pyramid/ui/use-number-pyramid-keyboard";
import { useNumberPyramidSoundEffects } from "@/games/number-pyramid/ui/use-number-pyramid-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { ERASE_INPUT_LABEL } from "@/games/play-vocabulary";

type NumberPyramidPlayProps = GamePlayScreenProps<
  NumberPyramidDifficulty,
  NumberPyramidResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    clues: NumberPyramidBoardState;
    board: NumberPyramidBoardState;
    memos: readonly NumberPyramidMemo[];
    sumCellIndices: readonly number[];
    selectedCellIndex: number | null;
    violations: NumberPyramidViolations;
    inputMode: NumberPyramidInputMode;
    inputDigits: readonly NumberPyramidDigit[];
    correctionCount: number;
    canErase: boolean;
    operation: NumberPyramidOperation | null;
    onSelectCell: (cellIndex: number) => void;
    onInputDigit: (digit: NumberPyramidDigit) => void;
    onErase: () => void;
    onToggleMemoInput: () => void;
  };

/** 上の段の数は何桁かのつながりなので、押した数字を示すのは、1桁で決まる下の段と、そのメモだけにする。 */
function listPickedDigits(
  { board, memos, inputMode }: NumberPyramidPlayProps,
  cellIndex: number | null,
): readonly number[] {
  if (cellIndex === null || cellIndex >= board.baseSize) {
    return [];
  }
  if (inputMode === "memo") {
    return memos[cellIndex]?.numbers ?? [];
  }
  const value = board.cells[cellIndex] ?? null;
  return value === null ? [] : [value];
}

export function NumberPyramidPlay(props: NumberPyramidPlayProps) {
  const {
    difficulty,
    progress,
    elapsedMs,
    result,
    recordFeedback,
    clues,
    board,
    memos,
    sumCellIndices,
    selectedCellIndex,
    violations,
    inputMode,
    inputDigits,
    correctionCount,
    canErase,
    operation,
    onSelectCell,
    onInputDigit,
    onErase,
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
  } = props;
  const playAreaRef = useRef<HTMLElement>(null);
  const playing = progress === "playing";

  function handleKeyCommand(command: NumberPyramidKeyCommand): void {
    switch (command.type) {
      case "digit":
        onInputDigit(command.digit);
        return;
      case "erase":
        onErase();
        return;
      case "toggle-memo":
        onToggleMemoInput();
        return;
      case "undo":
        onUndo();
        return;
    }
  }

  useNumberPyramidKeyboard({
    areaRef: playAreaRef,
    enabled: playing,
    clues,
    selectedCellIndex,
    onSelectCell,
    onCommand: handleKeyCommand,
  });

  useNumberPyramidSoundEffects(operation, progress, board.baseSize);

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      game={numberPyramidGameIdentity}
      metrics={[
        { type: "count", label: "入れ直し", count: correctionCount },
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
        <NumberPyramidResultScreen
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
      <div className="min-h-0 flex-1 px-2 pb-3 [container-type:size] max-sm:-mt-5 max-sm:pb-play-controls sm:px-6">
        {/* 高さの足りない画面でも盤面と操作の両方が収まるよう、操作の高さを除いた残りで盤面の大きさを決める。
            操作の高さは、上の余白 1.125rem・数字 6.25rem・間 0.75rem・ボタン 3rem に、端数を足して丸めた値。 */}
        <div className="mx-auto flex w-(--number-pyramid-board-size) flex-col [--number-pyramid-board-size:min(100cqw,38rem,calc(100cqh-var(--number-pyramid-input-height)))] [--number-pyramid-input-height:11.25rem] max-sm:h-full">
          <main className="max-sm:my-auto">
            <NumberPyramidClearAnimation
              active={progress === "clearing"}
              baseSize={board.baseSize}
              fillsSums={operation?.fillsSums ?? false}
              onComplete={onClearAnimationComplete}
            >
              <NumberPyramidBoard
                clues={clues}
                board={board}
                memos={memos}
                sumCellIndices={sumCellIndices}
                selectedCellIndex={selectedCellIndex}
                violations={violations}
                interactionDisabled={!playing}
                onSelectCell={onSelectCell}
              />
            </NumberPyramidClearAnimation>
          </main>
          <footer className="grid gap-play-groups pt-4.5">
            <NumberPyramidDigitPad
              inputDigits={inputDigits}
              pickedDigits={listPickedDigits(props, selectedCellIndex)}
              disabled={!playing}
              onInputDigit={onInputDigit}
            />
            <div className="flex items-center justify-between">
              <UndoButton disabled={!canUndo} onUndo={onUndo} />
              <PlayRoundButton
                icon={Eraser}
                accessibleName={ERASE_INPUT_LABEL}
                disabled={!canErase}
                onClick={onErase}
              />
              <MemoButton
                active={inputMode === "memo"}
                disabled={!playing}
                onToggle={onToggleMemoInput}
              />
            </div>
          </footer>
        </div>
      </div>
    </GamePlayFrame>
  );
}
