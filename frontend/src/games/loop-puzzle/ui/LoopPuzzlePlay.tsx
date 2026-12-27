import type { CSSProperties } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import type { LoopPuzzleResult } from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import type { LoopPuzzleBoard as LoopPuzzleBoardState } from "@/games/loop-puzzle/puzzle/board";
import {
  countLoopPuzzleLines,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import type { LoopPuzzleBoardStatus } from "@/games/loop-puzzle/puzzle/rules";
import type {
  LoopPuzzleCycleDirection,
  LoopPuzzleInputMode,
} from "@/games/loop-puzzle/puzzle/transitions";
import type { LoopPuzzleOperation } from "@/games/loop-puzzle/session/operation";
import {
  getBoardAspectRatio,
  getDotsWidthRatio,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { LoopPuzzleBoard } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard";
import { LoopPuzzleCrossInputToggle } from "@/games/loop-puzzle/ui/LoopPuzzleCrossInputToggle";
import { LoopPuzzleGround } from "@/games/loop-puzzle/ui/LoopPuzzleGround";
import { LoopPuzzleLoopNotice } from "@/games/loop-puzzle/ui/LoopPuzzleLoopNotice";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import { LoopPuzzleResultScreen } from "@/games/loop-puzzle/ui/result/LoopPuzzleResultScreen";
import { useLoopPuzzleSoundEffects } from "@/games/loop-puzzle/ui/use-loop-puzzle-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";

type LoopPuzzlePlayProps = GamePlayScreenProps<
  LoopPuzzleDifficulty,
  LoopPuzzleResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: LoopPuzzleBoardState;
    edgeStates: LoopPuzzleEdgeStates;
    boardStatus: LoopPuzzleBoardStatus;
    operations: readonly LoopPuzzleOperation[];
    inputMode: LoopPuzzleInputMode;
    onToggleCrossInput: () => void;
    onCycleEdge: (edge: number, direction: LoopPuzzleCycleDirection) => void;
    onBeginStroke: (dot: number) => void;
    onMoveStroke: (dot: number) => void;
    onEndStroke: () => void;
  };

/** 盤と同じ箱に入れる操作の並びの高さと、盤の上下の余白を、箱の高さから引いて求める。 */
const BOARD_WIDTH =
  "min(100cqw, (100cqh - 3.5rem - 3rem - var(--spacing-play-controls)) * var(--board-aspect-ratio), 40rem)";

export function LoopPuzzlePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  edgeStates,
  boardStatus,
  operations,
  inputMode,
  canUndo,
  canRestart,
  onToggleCrossInput,
  onCycleEdge,
  onBeginStroke,
  onMoveStroke,
  onEndStroke,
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
}: LoopPuzzlePlayProps) {
  useLoopPuzzleSoundEffects(
    operations,
    progress,
    countLoopPuzzleLines(edgeStates),
  );

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={LOOP_PUZZLE_DISPLAY_NAME}
      background={<LoopPuzzleGround />}
      groundDesign={loopPuzzleGroundDesign}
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
        <LoopPuzzleResultScreen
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
      {/* 操作の左右の端を盤にそろえるため、どちらも盤の幅を測れる1つの箱に入れる。 */}
      {/* 画面端から始まるタッチはブラウザの戻る操作に取られるので、盤面の左右に余白を残す。 */}
      <div
        // 見出しの字と操作から同じだけ離すため、見出しの字の下の余白を盤の置き場所に含める。下の空きには知らせの文を出す。
        className="-mt-4.5 flex min-h-0 flex-1 flex-col items-center px-1.75 [container-type:size]"
        style={
          {
            "--board-aspect-ratio": getBoardAspectRatio(board),
          } as CSSProperties
        }
      >
        <main className="grid min-h-0 w-full flex-1 grid-rows-[minmax(1.75rem,1fr)_auto_minmax(1.75rem,1fr)] justify-items-center">
          <div
            className="row-start-2 aspect-(--board-aspect-ratio)"
            style={{ width: BOARD_WIDTH }}
          >
            <LoopPuzzleBoard
              board={board}
              edgeStates={edgeStates}
              status={boardStatus}
              solved={progress !== "playing"}
              clearing={progress === "clearing"}
              interactionDisabled={progress !== "playing"}
              lastChangedEdge={operations.at(-1)?.edge}
              onCycleEdge={onCycleEdge}
              onBeginStroke={onBeginStroke}
              onMoveStroke={onMoveStroke}
              onEndStroke={onEndStroke}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </div>
          <div className="row-start-3 flex items-center">
            <LoopPuzzleLoopNotice
              splitIntoLoops={
                progress === "playing" && boardStatus.splitIntoLoops
              }
            />
          </div>
        </main>
        <footer
          className="mb-play-controls flex h-12 shrink-0 items-center justify-between"
          style={{
            width: `calc(${BOARD_WIDTH} * ${getDotsWidthRatio(board)})`,
          }}
        >
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
          <div className="w-1/3 min-w-24">
            <LoopPuzzleCrossInputToggle
              inputMode={inputMode}
              disabled={progress !== "playing"}
              onToggle={onToggleCrossInput}
            />
          </div>
        </footer>
      </div>
    </GamePlayFrame>
  );
}
