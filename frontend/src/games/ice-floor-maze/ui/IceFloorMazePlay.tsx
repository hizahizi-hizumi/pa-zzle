import { useEffect, useRef, useState } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import type { IceFloorMazeDifficulty } from "@/games/ice-floor-maze/difficulty";
import type {
  IceFloorMazeBlockedInput,
  IceFloorMazeLastSlide,
  IceFloorMazeResult,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import type { IceFloorMazeBoard as IceFloorMazeBoardState } from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";
import type { IceFloorMazeStateCell } from "@/games/ice-floor-maze/puzzle/state";
import { IceFloorMazeBoard } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard";
import {
  getIceFloorMazeClearScopeProps,
  iceFloorMazeClearedAwayProps,
  iceFloorMazeClearScopeClassName,
} from "@/games/ice-floor-maze/ui/board/play-ice-floor-maze-clear";
import { IceFloorMazeSwipeArea } from "@/games/ice-floor-maze/ui/IceFloorMazeSwipeArea";
import { IceFloorMazeTrappedNotice } from "@/games/ice-floor-maze/ui/IceFloorMazeTrappedNotice";
import { iceFloorMazeGameIdentity } from "@/games/ice-floor-maze/ui/ice-floor-maze-game-identity";
import { IceFloorMazeResultScreen } from "@/games/ice-floor-maze/ui/result/IceFloorMazeResultScreen";
import { useIceFloorMazeSoundEffects } from "@/games/ice-floor-maze/ui/use-ice-floor-maze-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

type IceFloorMazePlayProps = GamePlayScreenProps<
  IceFloorMazeDifficulty,
  IceFloorMazeResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: IceFloorMazeBoardState;
    cells: readonly IceFloorMazeStateCell[];
    blocks: readonly number[];
    goal: number;
    position: number;
    moveCount: number;
    isTrapped: boolean;
    lastSlide: IceFloorMazeLastSlide | null;
    blockedInput: IceFloorMazeBlockedInput | null;
    onSlide: (direction: IceFloorMazeDirection) => void;
  };

export function IceFloorMazePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  cells,
  blocks,
  goal,
  position,
  moveCount,
  isTrapped,
  lastSlide,
  blockedInput,
  onSlide,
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
}: IceFloorMazePlayProps) {
  const playAreaRef = useRef<HTMLElement>(null);
  const [slideAnimating, setSlideAnimating] = useState(false);
  const playing = progress === "playing";
  useIceFloorMazeSoundEffects(lastSlide, blockedInput, goal, progress);
  const showTrappedNotice =
    isTrapped && !(slideAnimating && lastSlide?.entersTrap === true);

  useEffect(() => {
    if (!playing) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      const direction = findArrowKeyDirection(event.key);
      // メニューとダイアログはプレイ領域の外へ描画されるため、window のキー入力をプレイ領域に限定する。
      const { target } = event;
      const targetsPlayArea =
        target === document.body ||
        (target instanceof Node && playAreaRef.current?.contains(target));
      if (
        !direction ||
        !targetsPlayArea ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }

      event.preventDefault();
      if (!event.repeat) {
        onSlide(direction);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onSlide, playing]);

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={iceFloorMazeGameIdentity}
      metrics={[
        { type: "count", label: "手数", count: moveCount },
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
        <IceFloorMazeResultScreen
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
        {...getIceFloorMazeClearScopeProps(!playing)}
        className={cn(
          "flex min-h-0 flex-1 flex-col",
          iceFloorMazeClearScopeClassName,
        )}
      >
        <IceFloorMazeSwipeArea disabled={!playing} onSwipe={onSlide}>
          <main className="flex min-h-0 flex-1 items-center justify-center px-3 py-2 sm:px-6">
            <IceFloorMazeBoard
              board={board}
              cells={cells}
              blocks={blocks}
              goal={goal}
              position={position}
              lastSlide={lastSlide}
              blockedInput={blockedInput}
              clearing={progress === "clearing"}
              onSlideAnimationActivityChange={setSlideAnimating}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </main>
          <footer className="h-[97px] shrink-0 px-4">
            {showTrappedNotice ? (
              <IceFloorMazeTrappedNotice
                canUndo={canUndo}
                onUndo={onUndo}
                onRestart={onRestart}
              />
            ) : (
              <div {...iceFloorMazeClearedAwayProps}>
                <div className="flex h-23 items-center justify-center">
                  <UndoButton disabled={!canUndo} onUndo={onUndo} />
                </div>
              </div>
            )}
          </footer>
        </IceFloorMazeSwipeArea>
      </div>
    </GamePlayFrame>
  );
}
