import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { fukumenzanCatalogEntry } from "@/app/game-integration/fukumenzan/fukumenzan-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createFukumenzanDiagnosticSnapshot } from "@/games/fukumenzan/diagnostics";
import type { FukumenzanDifficulty } from "@/games/fukumenzan/difficulty";
import {
  type FukumenzanResult,
  useFukumenzanPlay,
} from "@/games/fukumenzan/play/use-fukumenzan-play";
import { createFukumenzanPlayAttemptProgress } from "@/games/fukumenzan/play-attempt";
import {
  createFukumenzanPlayRecord,
  fukumenzanPlayRecordDefinition,
} from "@/games/fukumenzan/play-record";
import type { FukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";
import { selectFukumenzanProblemById } from "@/games/fukumenzan/problem-selection";
import { FukumenzanDiagnostics } from "@/games/fukumenzan/ui/FukumenzanDiagnostics";
import { FukumenzanPlay } from "@/games/fukumenzan/ui/FukumenzanPlay";

type PlayableFukumenzanProps = {
  difficulty: FukumenzanDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    FukumenzanDifficulty,
    FukumenzanProblemIdentity,
    FukumenzanResult
  >,
) {
  return createFukumenzanPlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableFukumenzan({
  difficulty,
  problemId,
}: PlayableFukumenzanProps) {
  const requestedProblem = useRequestedProblem(
    selectFukumenzanProblemById,
    difficulty,
    problemId,
  );
  const play = useFukumenzanPlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: fukumenzanCatalogEntry,
    play,
    playRecordDefinition: fukumenzanPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createFukumenzanPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createFukumenzanDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <FukumenzanPlay
        {...screenProps}
        problem={play.problem}
        letters={play.letters}
        puzzleState={play.puzzleState}
        leadingZeroLetters={play.leadingZeroLetters}
        miscalculatedColumns={play.miscalculatedColumns}
        undoCount={play.undoCount}
        operation={play.operation}
        notesMode={play.notesMode}
        selection={play.selection}
        onSelectionChange={play.setSelection}
        canUndo={play.canUndo}
        canRestart={play.canRestart}
        onPlaceDigit={play.placeDigit}
        onReturnDigit={play.returnDigit}
        onToggleCandidate={play.toggleCandidate}
        onToggleNotesMode={play.toggleNotesMode}
        onUndo={play.undo}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <FukumenzanDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
