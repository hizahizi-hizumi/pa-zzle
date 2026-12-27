import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { packingPuzzleCatalogEntry } from "@/app/game-integration/packing-puzzle/packing-puzzle-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createPackingPuzzleDiagnosticSnapshot } from "@/games/packing-puzzle/diagnostics";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import {
  type PackingPuzzleResult,
  usePackingPuzzlePlay,
} from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import { createPackingPuzzlePlayAttemptProgress } from "@/games/packing-puzzle/play-attempt";
import {
  createPackingPuzzlePlayRecord,
  packingPuzzlePlayRecordDefinition,
} from "@/games/packing-puzzle/play-record";
import type { PackingPuzzleProblemIdentity } from "@/games/packing-puzzle/problem/problem";
import { selectPackingPuzzleProblemById } from "@/games/packing-puzzle/problem-selection";
import { PackingPuzzleDiagnostics } from "@/games/packing-puzzle/ui/PackingPuzzleDiagnostics";
import { PackingPuzzlePlay } from "@/games/packing-puzzle/ui/PackingPuzzlePlay";

type PlayablePackingPuzzleProps = {
  difficulty: PackingPuzzleDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    PackingPuzzleDifficulty,
    PackingPuzzleProblemIdentity,
    PackingPuzzleResult
  >,
) {
  return createPackingPuzzlePlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayablePackingPuzzle({
  difficulty,
  problemId,
}: PlayablePackingPuzzleProps) {
  const requestedProblem = useRequestedProblem(
    selectPackingPuzzleProblemById,
    difficulty,
    problemId,
  );
  const play = usePackingPuzzlePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: packingPuzzleCatalogEntry,
    play,
    playRecordDefinition: packingPuzzlePlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createPackingPuzzlePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createPackingPuzzleDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <PackingPuzzlePlay
        {...screenProps}
        problem={play.session.problem}
        puzzleState={play.session.puzzleState}
        operation={play.operation}
        onTapPiece={play.tapPiece}
        onDropPiece={play.dropPiece}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <PackingPuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
