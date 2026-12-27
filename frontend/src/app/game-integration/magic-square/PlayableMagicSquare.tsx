import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { magicSquareCatalogEntry } from "@/app/game-integration/magic-square/magic-square-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createMagicSquareDiagnosticSnapshot } from "@/games/magic-square/diagnostics";
import type { MagicSquareDifficulty } from "@/games/magic-square/difficulty";
import {
  type MagicSquareResult,
  useMagicSquarePlay,
} from "@/games/magic-square/play/use-magic-square-play";
import { createMagicSquarePlayAttemptProgress } from "@/games/magic-square/play-attempt";
import {
  createMagicSquarePlayRecord,
  magicSquarePlayRecordDefinition,
} from "@/games/magic-square/play-record";
import type { MagicSquareProblemIdentity } from "@/games/magic-square/problem/problem";
import { selectMagicSquareProblemById } from "@/games/magic-square/problem-selection";
import { MagicSquareDiagnostics } from "@/games/magic-square/ui/MagicSquareDiagnostics";
import { MagicSquarePlay } from "@/games/magic-square/ui/MagicSquarePlay";

type PlayableMagicSquareProps = {
  difficulty: MagicSquareDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    MagicSquareDifficulty,
    MagicSquareProblemIdentity,
    MagicSquareResult
  >,
) {
  return createMagicSquarePlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableMagicSquare({
  difficulty,
  problemId,
}: PlayableMagicSquareProps) {
  const requestedProblem = useRequestedProblem(
    selectMagicSquareProblemById,
    difficulty,
    problemId,
  );
  const play = useMagicSquarePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: magicSquareCatalogEntry,
    play,
    playRecordDefinition: magicSquarePlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createMagicSquarePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createMagicSquareDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <MagicSquarePlay
        {...screenProps}
        givens={play.givens}
        board={play.board}
        selectedCellIndex={play.selectedCellIndex}
        lineEvaluations={play.lineEvaluations}
        inputMode={play.inputMode}
        valueStates={play.valueStates}
        correctionCount={play.correctionCount}
        operation={play.operation}
        onSelectCell={play.selectCell}
        onEnterValue={play.enterValue}
        onToggleMemoInput={play.toggleMemoInput}
        canUndo={play.canUndo}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <MagicSquareDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
