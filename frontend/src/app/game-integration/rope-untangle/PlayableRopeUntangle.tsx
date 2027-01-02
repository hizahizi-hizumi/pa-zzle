import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { ropeUntangleCatalogEntry } from "@/app/game-integration/rope-untangle/rope-untangle-catalog-entry";
import { createRopeUntangleDiagnosticSnapshot } from "@/games/rope-untangle/diagnostics";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import { useRopeUntanglePlay } from "@/games/rope-untangle/play/use-rope-untangle-play";
import { createRopeUntanglePlayAttemptProgress } from "@/games/rope-untangle/play-attempt";
import {
  createRopeUntanglePlayRecord,
  ropeUntanglePlayRecordDefinition,
} from "@/games/rope-untangle/play-record";
import { selectRopeUntangleProblemById } from "@/games/rope-untangle/problem-selection";
import { RopeUntangleDiagnostics } from "@/games/rope-untangle/ui/RopeUntangleDiagnostics";
import { RopeUntanglePlay } from "@/games/rope-untangle/ui/RopeUntanglePlay";

type PlayableRopeUntangleProps = {
  difficulty: RopeUntangleDifficulty;
  problemId: ProblemId;
};

export function PlayableRopeUntangle({
  difficulty,
  problemId,
}: PlayableRopeUntangleProps) {
  const requestedProblem = useRequestedProblem(
    selectRopeUntangleProblemById,
    difficulty,
    problemId,
  );
  const play = useRopeUntanglePlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: ropeUntangleCatalogEntry,
    play,
    playRecordDefinition: ropeUntanglePlayRecordDefinition,
    createPlayRecord: createRopeUntanglePlayRecord,
    createPlayAttemptProgress: createRopeUntanglePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createRopeUntangleDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <RopeUntanglePlay
        {...screenProps}
        board={play.board}
        ropes={play.ropes}
        moveCount={play.moveCount}
        selectedHole={play.selectedHole}
        notice={play.notice}
        onPressHole={play.pressHole}
        onDropEnd={play.dropEnd}
        onReleaseSelection={play.releaseSelection}
        canUndo={play.canUndo}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <RopeUntangleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
