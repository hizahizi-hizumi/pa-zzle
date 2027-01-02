import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { nurikabeCatalogEntry } from "@/app/game-integration/nurikabe/nurikabe-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createNurikabeDiagnosticSnapshot } from "@/games/nurikabe/diagnostics";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import {
  type NurikabeResult,
  useNurikabePlay,
} from "@/games/nurikabe/play/use-nurikabe-play";
import { createNurikabePlayAttemptProgress } from "@/games/nurikabe/play-attempt";
import {
  createNurikabePlayRecord,
  nurikabePlayRecordDefinition,
} from "@/games/nurikabe/play-record";
import type { NurikabeProblemIdentity } from "@/games/nurikabe/problem/problem";
import { selectNurikabeProblemById } from "@/games/nurikabe/problem-selection";
import { NurikabeDiagnostics } from "@/games/nurikabe/ui/NurikabeDiagnostics";
import { NurikabePlay } from "@/games/nurikabe/ui/NurikabePlay";

type PlayableNurikabeProps = {
  difficulty: NurikabeDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    NurikabeDifficulty,
    NurikabeProblemIdentity,
    NurikabeResult
  >,
) {
  return createNurikabePlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableNurikabe({
  difficulty,
  problemId,
}: PlayableNurikabeProps) {
  const requestedProblem = useRequestedProblem(
    selectNurikabeProblemById,
    difficulty,
    problemId,
  );
  const play = useNurikabePlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: nurikabeCatalogEntry,
    play,
    playRecordDefinition: nurikabePlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createNurikabePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createNurikabeDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <NurikabePlay
        {...screenProps}
        width={play.width}
        height={play.height}
        cells={play.cells}
        seaErasureCount={play.seaErasureCount}
        operation={play.operation}
        inputMode={play.inputMode}
        canUndo={play.canUndo}
        onToggleIslandInput={play.toggleIslandInput}
        onStartStroke={play.startStroke}
        onExtendStroke={play.extendStroke}
        onEndStroke={play.endStroke}
        onCancelStroke={play.cancelStroke}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <NurikabeDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
