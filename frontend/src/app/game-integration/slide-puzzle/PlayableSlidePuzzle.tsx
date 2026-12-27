import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { slidePuzzleCatalogEntry } from "@/app/game-integration/slide-puzzle/slide-puzzle-catalog-entry";
import { createSlidePuzzleDiagnosticSnapshot } from "@/games/slide-puzzle/diagnostics";
import type { SlidePuzzleDifficulty } from "@/games/slide-puzzle/difficulty";
import { useSlidePuzzlePlay } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import { createSlidePuzzlePlayAttemptProgress } from "@/games/slide-puzzle/play-attempt";
import {
  createSlidePuzzlePlayRecord,
  slidePuzzlePlayRecordDefinition,
} from "@/games/slide-puzzle/play-record";
import { selectSlidePuzzleProblemById } from "@/games/slide-puzzle/problem-selection";
import { SlidePuzzleDiagnostics } from "@/games/slide-puzzle/ui/SlidePuzzleDiagnostics";
import { SlidePuzzlePlay } from "@/games/slide-puzzle/ui/SlidePuzzlePlay";

type PlayableSlidePuzzleProps = {
  difficulty: SlidePuzzleDifficulty;
  problemId: ProblemId;
};

export function PlayableSlidePuzzle({
  difficulty,
  problemId,
}: PlayableSlidePuzzleProps) {
  const requestedProblem = useRequestedProblem(
    selectSlidePuzzleProblemById,
    difficulty,
    problemId,
  );
  const play = useSlidePuzzlePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: slidePuzzleCatalogEntry,
    play,
    playRecordDefinition: slidePuzzlePlayRecordDefinition,
    createPlayRecord: createSlidePuzzlePlayRecord,
    createPlayAttemptProgress: createSlidePuzzlePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createSlidePuzzleDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <SlidePuzzlePlay
        {...screenProps}
        board={play.board}
        moveCount={play.moveCount}
        operation={play.operation}
        onSlideTile={play.slideTile}
        onSlideInDirection={play.slideInDirection}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <SlidePuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
