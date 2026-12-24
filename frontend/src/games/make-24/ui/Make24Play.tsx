import { useRef } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import type {
  Make24Formula,
  Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import type { Make24FormulaEvaluation } from "@/games/make-24/puzzle/formula-reading";
import { FormulaKeypad } from "@/games/make-24/ui/formula/FormulaKeypad";
import { FormulaPanel } from "@/games/make-24/ui/formula/FormulaPanel";
import { FormulaStatusAnnouncement } from "@/games/make-24/ui/formula/FormulaStatusAnnouncement";
import { useFormulaClearHold } from "@/games/make-24/ui/formula/use-formula-clear-hold";
import { useFormulaKeyboard } from "@/games/make-24/ui/formula/use-formula-keyboard";
import { useFormulaSoundEffects } from "@/games/make-24/ui/formula/use-formula-sound-effects";
import { Make24ResultScreen } from "@/games/make-24/ui/result/Make24ResultScreen";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";

type Make24PlayProps = GamePlayScreenProps<Make24Difficulty, Make24Result> &
  RestartableGamePlayScreenProps & {
    numbers: readonly number[];
    formula: Make24Formula;
    pendingDigits: string | null;
    evaluation: Make24FormulaEvaluation;
    operation: Make24FormulaOperation | null;
    onInsertToken: (token: Make24FormulaToken) => void;
    onTypeDigit: (digit: string) => void;
    onDeleteToken: () => void;
    onMoveCaret: (caret: number) => void;
  };

export function Make24Play({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  numbers,
  formula,
  pendingDigits,
  evaluation,
  operation,
  onInsertToken,
  onTypeDigit,
  onDeleteToken,
  onMoveCaret,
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
}: Make24PlayProps) {
  const playAreaRef = useRef<HTMLElement>(null);
  useFormulaSoundEffects(operation, progress);
  useFormulaClearHold(progress === "clearing", onClearAnimationComplete);
  useFormulaKeyboard({
    areaRef: playAreaRef,
    formula,
    interactionDisabled: progress !== "playing",
    onInsertToken,
    onTypeDigit,
    onDeleteToken,
    onMoveCaret,
  });

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={MAKE_24_DISPLAY_NAME}
      metrics={[{ type: "elapsed-time", elapsedMs }]}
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
        <Make24ResultScreen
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
      <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 px-3 pt-2">
        <FormulaPanel
          formula={formula}
          pendingDigits={pendingDigits}
          evaluation={evaluation}
          operation={operation}
          cleared={progress !== "playing"}
          onMoveCaret={onMoveCaret}
        />
      </main>
      <FormulaKeypad
        numbers={numbers}
        formula={formula}
        pendingDigits={pendingDigits}
        onInsertToken={onInsertToken}
        onDeleteToken={onDeleteToken}
        onMoveCaret={onMoveCaret}
      />
      <FormulaStatusAnnouncement
        formula={formula}
        evaluation={evaluation}
        operation={operation}
        cleared={progress !== "playing"}
      />
    </GamePlayFrame>
  );
}
