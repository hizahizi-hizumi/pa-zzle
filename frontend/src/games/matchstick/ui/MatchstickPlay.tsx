import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import type {
  MatchstickOperation,
  MatchstickRefusal,
  MatchstickResult,
} from "@/games/matchstick/play/use-matchstick-play";
import type {
  MatchstickBoard as MatchstickBoardCells,
  MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import {
  countRemainingMatchstickMoves,
  type MatchstickPuzzle,
} from "@/games/matchstick/puzzle/moves";
import { MatchstickClearAnimation } from "@/games/matchstick/ui/board/clear/MatchstickClearAnimation";
import { MatchstickBoard } from "@/games/matchstick/ui/board/MatchstickBoard";
import { matchstickGameIdentity } from "@/games/matchstick/ui/matchstick-game-identity";
import { MatchstickResultScreen } from "@/games/matchstick/ui/result/MatchstickResultScreen";
import { useMatchstickSoundEffects } from "@/games/matchstick/ui/use-matchstick-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";

type MatchstickPlayProps = GamePlayScreenProps<
  MatchstickDifficulty,
  MatchstickResult
> &
  RestartableGamePlayScreenProps & {
    puzzle: MatchstickPuzzle;
    board: MatchstickBoardCells;
    liftedStick: MatchstickPlace | null;
    operation: MatchstickOperation | null;
    refusal: MatchstickRefusal | null;
    onLiftStick: (stick: MatchstickPlace) => void;
    onReleaseStick: () => void;
    onMoveStick: (stick: MatchstickPlace, destination: MatchstickPlace) => void;
  };

export function MatchstickPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  puzzle,
  board,
  liftedStick,
  operation,
  refusal,
  onLiftStick,
  onReleaseStick,
  onMoveStick,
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
}: MatchstickPlayProps) {
  useMatchstickSoundEffects(operation, refusal, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={matchstickGameIdentity}
      metrics={[
        {
          type: "count",
          label: "あと",
          count: countRemainingMatchstickMoves(puzzle, board),
          unit: "本",
          attentionId: refusal?.id,
          reservedDigits: 1,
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
        <MatchstickResultScreen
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
      <main className="min-h-0 flex-1 pb-5.25 [--matchstick-board-inset:0_--spacing(3.5)] sm:[--matchstick-board-inset:0_--spacing(6)]">
        <MatchstickClearAnimation
          active={progress === "clearing"}
          onComplete={onClearAnimationComplete}
        >
          <MatchstickBoard
            puzzle={puzzle}
            board={board}
            liftedStick={liftedStick}
            refusal={refusal}
            interactionDisabled={progress !== "playing"}
            onLiftStick={onLiftStick}
            onReleaseStick={onReleaseStick}
            onMoveStick={onMoveStick}
          />
        </MatchstickClearAnimation>
      </main>
    </GamePlayFrame>
  );
}
