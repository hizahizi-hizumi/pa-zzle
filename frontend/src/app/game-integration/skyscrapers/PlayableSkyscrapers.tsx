import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { skyscrapersCatalogEntry } from "@/app/game-integration/skyscrapers/skyscrapers-catalog-entry";
import { createSkyscrapersDiagnosticSnapshot } from "@/games/skyscrapers/diagnostics";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import {
  type SkyscrapersResult,
  useSkyscrapersPlay,
} from "@/games/skyscrapers/play/use-skyscrapers-play";
import { createSkyscrapersPlayAttemptProgress } from "@/games/skyscrapers/play-attempt";
import {
  createSkyscrapersPlayRecord,
  skyscrapersPlayRecordDefinition,
} from "@/games/skyscrapers/play-record";
import type { SkyscrapersProblemIdentity } from "@/games/skyscrapers/problem/problem";
import { selectSkyscrapersProblemById } from "@/games/skyscrapers/problem-selection";
import { SkyscrapersDiagnostics } from "@/games/skyscrapers/ui/SkyscrapersDiagnostics";
import { SkyscrapersPlay } from "@/games/skyscrapers/ui/SkyscrapersPlay";

type PlayableSkyscrapersProps = {
  difficulty: SkyscrapersDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    SkyscrapersDifficulty,
    SkyscrapersProblemIdentity,
    SkyscrapersResult
  >,
) {
  return createSkyscrapersPlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableSkyscrapers({
  difficulty,
  problemId,
}: PlayableSkyscrapersProps) {
  const requestedProblem = useRequestedProblem(
    selectSkyscrapersProblemById,
    difficulty,
    problemId,
  );
  const play = useSkyscrapersPlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: skyscrapersCatalogEntry,
    play,
    playRecordDefinition: skyscrapersPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createSkyscrapersPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createSkyscrapersDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <SkyscrapersPlay
        {...screenProps}
        city={play.city}
        selectedCellIndex={play.selectedCellIndex}
        inputMode={play.inputMode}
        canInputHeight={play.canInputHeight}
        retractionCount={play.retractionCount}
        operation={play.operation}
        canUndo={play.canUndo}
        onSelectCell={play.selectCell}
        onViewFrom={play.viewFrom}
        onInputHeight={play.inputHeight}
        onClearLot={play.clearLot}
        onToggleMemoInput={play.toggleMemoInput}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <SkyscrapersDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
