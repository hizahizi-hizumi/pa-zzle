import { useEffect, useRef, useState } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import type { HitofudePuzzleDifficulty } from "@/games/hitofude-puzzle/difficulty";
import { HITOFUDE_PUZZLE_DISPLAY_NAME } from "@/games/hitofude-puzzle/display-name";
import type {
  HitofudePuzzleBlockedMove,
  HitofudePuzzlePathNotice,
  HitofudePuzzleResult,
} from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import type {
  HitofudePuzzleBoard as HitofudePuzzleBoardState,
  HitofudePuzzleDirection,
} from "@/games/hitofude-puzzle/puzzle/board";
import type { HitofudePuzzleTraceStep } from "@/games/hitofude-puzzle/puzzle/transitions";
import { HitofudePuzzleBoard } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleBoard";
import { HitofudePuzzleGround } from "@/games/hitofude-puzzle/ui/HitofudePuzzleGround";
import { HitofudePuzzleStatusAnnouncement } from "@/games/hitofude-puzzle/ui/HitofudePuzzlePlay/HitofudePuzzleStatusAnnouncement";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";
import { HitofudePuzzleResultScreen } from "@/games/hitofude-puzzle/ui/result/HitofudePuzzleResultScreen";
import { useHitofudePuzzleSoundEffects } from "@/games/hitofude-puzzle/ui/use-hitofude-puzzle-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type HitofudePuzzlePlayProps = GamePlayScreenProps<
  HitofudePuzzleDifficulty,
  HitofudePuzzleResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: HitofudePuzzleBoardState;
    path: readonly number[];
    isDeadEnd: boolean;
    blockedMove: HitofudePuzzleBlockedMove | null;
    pathNotice: HitofudePuzzlePathNotice | null;
    backtrackCount: number;
    undoCount: number;
    onBeginStroke: (cell: number) => void;
    onTraceStroke: (step: HitofudePuzzleTraceStep) => void;
    onEndStroke: () => void;
    onMoveHeadToward: (direction: HitofudePuzzleDirection) => void;
  };

export function HitofudePuzzlePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  path,
  isDeadEnd,
  blockedMove,
  pathNotice,
  backtrackCount,
  undoCount,
  canUndo,
  canRestart,
  onBeginStroke,
  onTraceStroke,
  onEndStroke,
  onMoveHeadToward,
  onUndo,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: HitofudePuzzlePlayProps) {
  const playAreaRef = useRef<HTMLElement>(null);
  const [boardFocused, setBoardFocused] = useState(false);
  useHitofudePuzzleSoundEffects(pathNotice, progress, path.length);

  useEffect(() => {
    if (progress !== "playing") {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      const direction = findArrowKeyDirection(event.key);
      // メニューやダイアログはプレイ画面の外へ描画される。そこでの操作は盤面へ流さない。
      const { target } = event;
      const targetsPlayArea =
        target === document.body ||
        (target instanceof Node && playAreaRef.current?.contains(target));
      if (
        !direction ||
        !targetsPlayArea ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }

      event.preventDefault();
      onMoveHeadToward(direction);
    }

    // 見出しのメニューボタンが下向き矢印キーで開くため、捕捉段階で既定の動作を止める。
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [onMoveHeadToward, progress]);

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={HITOFUDE_PUZZLE_DISPLAY_NAME}
      background={<HitofudePuzzleGround />}
      groundDesign={hitofudePuzzleGroundDesign}
      metrics={[
        { type: "count", label: "引き直し", count: backtrackCount },
        { type: "elapsed-time", elapsedMs },
        { type: "count", label: PLAY_OPERATION_LABELS.undo, count: undoCount },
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
        <HitofudePuzzleResultScreen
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
      {/* 画面端から始まるタッチはブラウザの戻る操作に取られるので、盤面の左右に余白を残す。 */}
      <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size] sm:px-6">
        <div
          className="relative aspect-square w-[min(100cqw,100cqh,40rem)]"
          onFocus={() => setBoardFocused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setBoardFocused(false);
            }
          }}
        >
          <HitofudePuzzleBoard
            board={board}
            path={path}
            isDeadEnd={isDeadEnd}
            blockedMove={blockedMove}
            solved={progress !== "playing"}
            clearing={progress === "clearing"}
            interactionDisabled={progress !== "playing"}
            onBeginStroke={onBeginStroke}
            onTraceStroke={onTraceStroke}
            onEndStroke={onEndStroke}
            onClearAnimationComplete={onClearAnimationComplete}
          />
        </div>
        <HitofudePuzzleStatusAnnouncement
          board={board}
          notice={pathNotice}
          isDeadEnd={isDeadEnd}
          solved={progress !== "playing"}
          boardFocused={boardFocused}
        />
      </main>
      <footer className="grid h-28 shrink-0 items-end px-4 pb-2">
        <div className="flex h-14 items-center justify-center">
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </div>
      </footer>
    </GamePlayFrame>
  );
}
