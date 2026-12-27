import { useRef } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import type { Make24FormulaEvaluation } from "@/games/make-24/puzzle/formula-reading";
import { FormulaKeypad } from "@/games/make-24/ui/board/FormulaKeypad";
import { FormulaPanel } from "@/games/make-24/ui/board/FormulaPanel";
import { FormulaStatusAnnouncement } from "@/games/make-24/ui/board/FormulaStatusAnnouncement";
import {
  formulaBoardSizes,
  getFormulaBoardSizeStyle,
  getFormulaBoardWidth,
} from "@/games/make-24/ui/board/formula-board-size";
import { useFormulaClearHold } from "@/games/make-24/ui/board/use-formula-clear-hold";
import { useFormulaKeyboard } from "@/games/make-24/ui/board/use-formula-keyboard";
import { useFormulaSoundEffects } from "@/games/make-24/ui/board/use-formula-sound-effects";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import { make24GroundDesign } from "@/games/make-24/ui/make-24-ground-design";
import { Make24ResultScreen } from "@/games/make-24/ui/result/Make24ResultScreen";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";

const boardStyle = {
  ...getFormulaBoardSizeStyle(formulaBoardSizes.play),
  width: getFormulaBoardWidth(formulaBoardSizes.play),
};

type Make24PlayProps = GamePlayScreenProps<Make24Difficulty, Make24Result> &
  RestartableGamePlayScreenProps & {
    numbers: readonly number[];
    formula: Make24Formula;
    pendingDigits: string | null;
    evaluation: Make24FormulaEvaluation;
    operation: Make24FormulaOperation | null;
    onInput: (input: Make24FormulaInput) => void;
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
  onInput,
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
  const interactionDisabled = progress !== "playing";
  useFormulaSoundEffects(operation, progress);
  useFormulaClearHold(progress === "clearing", onClearAnimationComplete);
  useFormulaKeyboard({
    areaRef: playAreaRef,
    formula,
    interactionDisabled,
    onInput,
  });

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={MAKE_24_DISPLAY_NAME}
      background={<Make24Ground />}
      groundDesign={make24GroundDesign}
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
      {/* 結果へ移るとき、画面を切り抜くピースの上の辺と左右の辺のくぼみの間に、式が入る高さに置く。 */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-1.5 pb-3.5 max-sm:-mt-5 max-sm:pb-play-controls [container-type:size]">
        <div
          className="mx-auto flex min-h-full flex-col justify-center"
          style={boardStyle}
        >
          <main className="max-sm:my-auto">
            <FormulaPanel
              numbers={numbers}
              formula={formula}
              pendingDigits={pendingDigits}
              evaluation={evaluation}
              operation={operation}
              cleared={progress !== "playing"}
              interactionDisabled={interactionDisabled}
              onInput={onInput}
            />
          </main>
          <footer className="sm:mt-(--formula-paper-gap)">
            <FormulaKeypad
              numbers={numbers}
              formula={formula}
              pendingDigits={pendingDigits}
              operation={operation}
              cleared={progress !== "playing"}
              interactionDisabled={interactionDisabled}
              onInput={onInput}
            />
          </footer>
        </div>
      </div>
      <FormulaStatusAnnouncement
        formula={formula}
        evaluation={evaluation}
        operation={operation}
        cleared={progress !== "playing"}
      />
    </GamePlayFrame>
  );
}
