import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { tentsCatalogEntry } from "@/app/game-integration/tents/tents-catalog-entry";
import { createTentsDiagnosticSnapshot } from "@/games/tents/diagnostics";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import {
  type TentsResult,
  useTentsPlay,
} from "@/games/tents/play/use-tents-play";
import { createTentsPlayAttemptProgress } from "@/games/tents/play-attempt";
import {
  createTentsPlayRecord,
  tentsPlayRecordDefinition,
} from "@/games/tents/play-record";
import type { TentsProblemIdentity } from "@/games/tents/problem/problem";
import { selectTentsProblemById } from "@/games/tents/problem-selection";
import { TentsDiagnostics } from "@/games/tents/ui/TentsDiagnostics";
import { TentsPlay } from "@/games/tents/ui/TentsPlay";

type PlayableTentsProps = {
  difficulty: TentsDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    TentsDifficulty,
    TentsProblemIdentity,
    TentsResult
  >,
) {
  return createTentsPlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableTents({ difficulty, problemId }: PlayableTentsProps) {
  const requestedProblem = useRequestedProblem(
    selectTentsProblemById,
    difficulty,
    problemId,
  );
  const play = useTentsPlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: tentsCatalogEntry,
    play,
    playRecordDefinition: tentsPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createTentsPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createTentsDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <TentsPlay
        {...screenProps}
        board={play.board}
        operation={play.operation}
        removedTentCount={play.removedTentCount}
        canUndo={play.canUndo}
        inputMode={play.inputMode}
        onToggleGrassInput={play.toggleGrassInput}
        onPressCell={play.pressCell}
        onPlaceCell={play.placeCell}
        onSweepGrass={play.sweepGrass}
        onSweepEnd={play.endSweep}
        onSweepCancel={play.cancelSweep}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <TentsDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
