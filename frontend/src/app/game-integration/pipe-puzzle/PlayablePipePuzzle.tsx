import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { pipePuzzleCatalogEntry } from "@/app/game-integration/pipe-puzzle/pipe-puzzle-catalog-entry";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createPipePuzzleDiagnosticSnapshot } from "@/games/pipe-puzzle/diagnostics";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import { usePipePuzzlePlay } from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import { createPipePuzzlePlayAttemptProgress } from "@/games/pipe-puzzle/play-attempt";
import {
  createPipePuzzlePlayRecord,
  pipePuzzlePlayRecordDefinition,
} from "@/games/pipe-puzzle/play-record";
import { selectPipePuzzleProblemById } from "@/games/pipe-puzzle/problem-selection";
import { PipePuzzleDiagnostics } from "@/games/pipe-puzzle/ui/PipePuzzleDiagnostics";
import { PipePuzzlePlay } from "@/games/pipe-puzzle/ui/PipePuzzlePlay";

type PlayablePipePuzzleProps = {
  difficulty: PipePuzzleDifficulty;
  problemId: ProblemId;
};

export function PlayablePipePuzzle({
  difficulty,
  problemId,
}: PlayablePipePuzzleProps) {
  const requestedProblem = useRequestedProblem(
    selectPipePuzzleProblemById,
    difficulty,
    problemId,
  );
  const play = usePipePuzzlePlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: pipePuzzleCatalogEntry,
    play,
    playRecordDefinition: pipePuzzlePlayRecordDefinition,
    createPlayRecord: createPipePuzzlePlayRecord,
    createPlayAttemptProgress: createPipePuzzlePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createPipePuzzleDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <PipePuzzlePlay
        {...screenProps}
        board={play.board}
        boardState={play.boardState}
        operation={play.operation}
        inputMode={play.inputMode}
        onChangeInputMode={play.changeInputMode}
        onPressCell={play.pressCell}
        onToggleLock={play.toggleLock}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <PipePuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
