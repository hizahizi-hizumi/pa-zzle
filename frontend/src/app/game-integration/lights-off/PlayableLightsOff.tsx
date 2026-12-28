import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { lightsOffCatalogEntry } from "@/app/game-integration/lights-off/lights-off-catalog-entry";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createLightsOffDiagnosticSnapshot } from "@/games/lights-off/diagnostics";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import { useLightsOffPlay } from "@/games/lights-off/play/use-lights-off-play";
import { createLightsOffPlayAttemptProgress } from "@/games/lights-off/play-attempt";
import {
  createLightsOffPlayRecord,
  lightsOffPlayRecordDefinition,
} from "@/games/lights-off/play-record";
import { selectLightsOffProblemById } from "@/games/lights-off/problem-selection";
import { LightsOffDiagnostics } from "@/games/lights-off/ui/LightsOffDiagnostics";
import { LightsOffPlay } from "@/games/lights-off/ui/LightsOffPlay";

type PlayableLightsOffProps = {
  difficulty: LightsOffDifficulty;
  problemId: ProblemId;
};

export function PlayableLightsOff({
  difficulty,
  problemId,
}: PlayableLightsOffProps) {
  const requestedProblem = useRequestedProblem(
    selectLightsOffProblemById,
    difficulty,
    problemId,
  );
  const play = useLightsOffPlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: lightsOffCatalogEntry,
    play,
    playRecordDefinition: lightsOffPlayRecordDefinition,
    createPlayRecord: createLightsOffPlayRecord,
    createPlayAttemptProgress: createLightsOffPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createLightsOffDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <LightsOffPlay
        {...screenProps}
        board={play.board}
        lights={play.lights}
        presses={play.presses}
        markedCellCount={play.markedCellCount}
        minimumPressCount={play.minimumPressCount}
        operation={play.operation}
        onPressCell={play.pressCell}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <LightsOffDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
