import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { lightUpCatalogEntry } from "@/app/game-integration/light-up/light-up-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createLightUpDiagnosticSnapshot } from "@/games/light-up/diagnostics";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import {
  type LightUpResult,
  useLightUpPlay,
} from "@/games/light-up/play/use-light-up-play";
import { createLightUpPlayAttemptProgress } from "@/games/light-up/play-attempt";
import {
  createLightUpPlayRecord,
  lightUpPlayRecordDefinition,
} from "@/games/light-up/play-record";
import type { LightUpProblemIdentity } from "@/games/light-up/problem/problem";
import { selectLightUpProblemById } from "@/games/light-up/problem-selection";
import { LightUpDiagnostics } from "@/games/light-up/ui/LightUpDiagnostics";
import { LightUpPlay } from "@/games/light-up/ui/LightUpPlay";

type PlayableLightUpProps = {
  difficulty: LightUpDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    LightUpDifficulty,
    LightUpProblemIdentity,
    LightUpResult
  >,
) {
  return createLightUpPlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableLightUp({
  difficulty,
  problemId,
}: PlayableLightUpProps) {
  const requestedProblem = useRequestedProblem(
    selectLightUpProblemById,
    difficulty,
    problemId,
  );
  const play = useLightUpPlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: lightUpCatalogEntry,
    play,
    playRecordDefinition: lightUpPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createLightUpPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createLightUpDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <LightUpPlay
        {...screenProps}
        size={play.size}
        cells={play.cells}
        removedBulbCount={play.removedBulbCount}
        operation={play.operation}
        canUndo={play.canUndo}
        inputMode={play.inputMode}
        onToggleMarkInput={play.toggleMarkInput}
        onPressCell={play.pressCell}
        onPlaceCell={play.placeCell}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <LightUpDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
