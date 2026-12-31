import { useRef } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import type { Make24FormulaEvaluation } from "@/games/make-24/puzzle/formula-reading";
import { animateFormulaClear } from "@/games/make-24/ui/board/clear-animation";
import { FormulaKeypad } from "@/games/make-24/ui/board/FormulaKeypad";
import { FormulaPanel } from "@/games/make-24/ui/board/FormulaPanel";
import { FormulaStatusAnnouncement } from "@/games/make-24/ui/board/FormulaStatusAnnouncement";
import {
  formulaBoardSizes,
  getFormulaBoardSizeStyle,
  getFormulaBoardWidth,
} from "@/games/make-24/ui/board/formula-board-size";
import { formulaPanelGeometry } from "@/games/make-24/ui/board/formula-layout";
import { useFormulaKeyboard } from "@/games/make-24/ui/board/use-formula-keyboard";
import { useFormulaSoundEffects } from "@/games/make-24/ui/board/use-formula-sound-effects";
import { make24GameIdentity } from "@/games/make-24/ui/make-24-game-identity";
import { Make24ResultScreen } from "@/games/make-24/ui/result/Make24ResultScreen";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";

/**
 * 結果へ移るとき、画面は真ん中に置いたピースの形に切り抜かれ、上と左右の辺のくぼみが、画面の短い辺の 0.225 倍まで入る。
 * 24ができた式を、上のくぼみの下で、左右のくぼみより上に置く。
 */
const CLEARED_FORMULA_ABOVE_SCREEN_CENTER = "20vmin";
/** 式の面の真ん中から上へ、式の真ん中までの長さ。式の面の高さに対する割合。 */
const FORMULA_ABOVE_PANEL_CENTER = `${50 - (100 * formulaPanelGeometry.formulaCenter) / formulaPanelGeometry.height}%`;
const FORMULA_ABOVE_SCREEN_BOTTOM = `var(--formula-area-bottom) + (100cqh + var(--formula-keypad-height)) / 2 + ${FORMULA_ABOVE_PANEL_CENTER}`;
const clearedShift = `max(0px, ${FORMULA_ABOVE_SCREEN_BOTTOM} - 50dvh - ${CLEARED_FORMULA_ABOVE_SCREEN_CENTER})`;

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
      onSkipClear={onClearAnimationComplete}
      game={make24GameIdentity}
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
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-1.5 pb-(--formula-area-bottom) [--formula-area-bottom:0.875rem] [--formula-play-panel-gap:2.25rem] max-sm:-mt-5 max-sm:[--formula-play-panel-gap:0rem] max-sm:[--formula-area-bottom:var(--spacing-play-controls)] [container-type:size]">
        <div
          className="mx-auto flex min-h-full flex-col justify-center"
          style={boardStyle}
        >
          <BoardClearAnimation
            active={progress === "clearing"}
            cleared={progress !== "playing"}
            onComplete={onClearAnimationComplete}
            animate={animateFormulaClear}
          >
            <main className="max-sm:my-auto">
              <FormulaPanel
                numbers={numbers}
                formula={formula}
                pendingDigits={pendingDigits}
                evaluation={evaluation}
                operation={operation}
                cleared={progress !== "playing"}
                clearedShift={clearedShift}
                interactionDisabled={interactionDisabled}
                onInput={onInput}
              />
            </main>
            <footer className="mt-(--formula-panel-gap)">
              <FormulaKeypad
                numbers={numbers}
                formula={formula}
                pendingDigits={pendingDigits}
                cleared={progress !== "playing"}
                interactionDisabled={interactionDisabled}
                onInput={onInput}
              />
            </footer>
          </BoardClearAnimation>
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
