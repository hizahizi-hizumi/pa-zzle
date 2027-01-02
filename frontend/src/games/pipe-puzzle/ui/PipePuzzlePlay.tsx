import type { CSSProperties } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import type { PipePuzzleOperation } from "@/games/pipe-puzzle/play/operation";
import type { PipePuzzleResult } from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import type {
  PipePuzzleBoard as PipePuzzleBoardShape,
  PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { PipePuzzleClearAnimation } from "@/games/pipe-puzzle/ui/board/clear/PipePuzzleClearAnimation";
import { PipePuzzleBoard } from "@/games/pipe-puzzle/ui/board/PipePuzzleBoard";
import { PipePuzzleInputModeToggle } from "@/games/pipe-puzzle/ui/PipePuzzleInputModeToggle";
import { pipePuzzleGameIdentity } from "@/games/pipe-puzzle/ui/pipe-puzzle-game-identity";
import { PipePuzzleResultScreen } from "@/games/pipe-puzzle/ui/result/PipePuzzleResultScreen";
import { usePipePuzzleSoundEffects } from "@/games/pipe-puzzle/ui/use-pipe-puzzle-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";

type PipePuzzlePlayProps = GamePlayScreenProps<
  PipePuzzleDifficulty,
  PipePuzzleResult
> &
  RestartableGamePlayScreenProps & {
    board: PipePuzzleBoardShape;
    boardState: PipePuzzleBoardState;
    operation: PipePuzzleOperation | null;
    inputMode: PipePuzzleInputMode;
    onChangeInputMode: (inputMode: PipePuzzleInputMode) => void;
    onPressCell: (cellIndex: number) => void;
    onToggleLock: (cellIndex: number) => void;
  };

/** 盤と同じ箱に入れる切り替えの高さと、その上下の余白を、箱の高さから引いて求める。 */
const BOARD_WIDTH =
  "min(100cqw, (100cqh - 3rem - 2 * var(--spacing-play-controls)) * var(--board-aspect-ratio), 40rem)";

export function PipePuzzlePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  boardState,
  operation,
  inputMode,
  onChangeInputMode,
  onPressCell,
  onToggleLock,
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
}: PipePuzzlePlayProps) {
  const { skipClearSound } = usePipePuzzleSoundEffects(operation, progress);
  const interactionDisabled = progress !== "playing";

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={pipePuzzleGameIdentity}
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
        <PipePuzzleResultScreen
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
      <div className="min-h-0 flex-1 px-3 sm:px-6">
        <div
          className="flex size-full flex-col items-center [container-type:size]"
          style={
            {
              "--board-aspect-ratio": board.columns / board.rows,
            } as CSSProperties
          }
        >
          <main className="flex min-h-0 w-full flex-1 items-center justify-center">
            <div
              className="aspect-(--board-aspect-ratio)"
              style={{ width: BOARD_WIDTH }}
            >
              <PipePuzzleClearAnimation
                solved={interactionDisabled}
                clearing={progress === "clearing"}
                board={board}
                turns={boardState.turns}
                onSkip={skipClearSound}
                onComplete={onClearAnimationComplete}
              >
                <PipePuzzleBoard
                  board={board}
                  boardState={boardState}
                  interactionDisabled={interactionDisabled}
                  operation={operation}
                  solved={interactionDisabled}
                  onPressCell={onPressCell}
                  onToggleLock={onToggleLock}
                />
              </PipePuzzleClearAnimation>
            </div>
          </main>
          <footer
            className="mb-play-controls shrink-0"
            style={{ width: BOARD_WIDTH }}
          >
            <PipePuzzleInputModeToggle
              inputMode={inputMode}
              disabled={interactionDisabled}
              onChange={onChangeInputMode}
            />
          </footer>
        </div>
      </div>
    </GamePlayFrame>
  );
}
