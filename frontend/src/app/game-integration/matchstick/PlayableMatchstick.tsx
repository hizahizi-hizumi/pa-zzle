import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { matchstickCatalogEntry } from "@/app/game-integration/matchstick/matchstick-catalog-entry";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createMatchstickDiagnosticSnapshot } from "@/games/matchstick/diagnostics";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import { useMatchstickPlay } from "@/games/matchstick/play/use-matchstick-play";
import { createMatchstickPlayAttemptProgress } from "@/games/matchstick/play-attempt";
import {
  createMatchstickPlayRecord,
  matchstickPlayRecordDefinition,
} from "@/games/matchstick/play-record";
import { selectMatchstickProblemById } from "@/games/matchstick/problem-selection";
import { MatchstickDiagnostics } from "@/games/matchstick/ui/MatchstickDiagnostics";
import { MatchstickPlay } from "@/games/matchstick/ui/MatchstickPlay";

type PlayableMatchstickProps = {
  difficulty: MatchstickDifficulty;
  problemId: ProblemId;
};

export function PlayableMatchstick({
  difficulty,
  problemId,
}: PlayableMatchstickProps) {
  const requestedProblem = useRequestedProblem(
    selectMatchstickProblemById,
    difficulty,
    problemId,
  );
  const play = useMatchstickPlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: matchstickCatalogEntry,
    play,
    playRecordDefinition: matchstickPlayRecordDefinition,
    createPlayRecord: createMatchstickPlayRecord,
    createPlayAttemptProgress: createMatchstickPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createMatchstickDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <MatchstickPlay
        {...screenProps}
        puzzle={play.problem}
        board={play.board}
        liftedStick={play.liftedStick}
        operation={play.operation}
        refusal={play.refusal}
        onLiftStick={play.liftStick}
        onReleaseStick={play.releaseStick}
        onMoveStick={play.moveStick}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <MatchstickDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
