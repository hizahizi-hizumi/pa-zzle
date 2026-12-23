import { useMemo, useRef } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type {
  Make24Operation,
  Make24Selection,
} from "@/games/make-24/play/press";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import { isLastMake24CardLeft } from "@/games/make-24/puzzle/rules";
import { MAKE_24_BOARD_HEIGHT } from "@/games/make-24/ui/board/board-geometry";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { Make24UndoPad } from "@/games/make-24/ui/board/Make24UndoPad";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import { Make24ResultScreen } from "@/games/make-24/ui/result/Make24ResultScreen";
import { useMake24SoundEffects } from "@/games/make-24/ui/use-make-24-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

type Make24PlayProps = GamePlayScreenProps<Make24Difficulty, Make24Result> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    cards: Make24Cards;
    selection: Make24Selection | null;
    operation: Make24Operation | null;
    onPressCard: (cardIndex: number) => void;
    onPressOperator: (operator: Make24Operator) => void;
    onClearSelection: () => void;
  };

export function Make24Play({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  cards,
  selection,
  operation,
  canUndo,
  onPressCard,
  onPressOperator,
  onClearSelection,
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
}: Make24PlayProps) {
  useMake24SoundEffects(operation, progress);
  const playAreaRef = useRef<HTMLElement>(null);
  const keyboardShortcuts = useMemo(
    () => ({ areaRef: playAreaRef, onClearSelection, onUndo }),
    [onClearSelection, onUndo],
  );

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={MAKE_24_DISPLAY_NAME}
      background={<Make24Ground />}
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
      <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size]">
        <div
          style={{
            width: `min(100cqw, 100cqh * ${100 / MAKE_24_BOARD_HEIGHT}, 40rem)`,
          }}
        >
          <Make24ClearAnimation
            active={progress === "clearing"}
            onComplete={onClearAnimationComplete}
          >
            <Make24Board
              cards={cards}
              selection={selection}
              operation={operation}
              completed={progress !== "playing"}
              interactionDisabled={progress !== "playing"}
              keyboardShortcuts={keyboardShortcuts}
              onPressCard={onPressCard}
              onPressOperator={onPressOperator}
            />
          </Make24ClearAnimation>
        </div>
      </main>
      <footer className="flex h-16 shrink-0 items-center justify-center px-4 pb-2">
        <Make24UndoPad
          canUndo={canUndo}
          onlyWayForward={progress === "playing" && isLastMake24CardLeft(cards)}
          operation={operation}
          onUndo={onUndo}
        />
      </footer>
    </GamePlayFrame>
  );
}
