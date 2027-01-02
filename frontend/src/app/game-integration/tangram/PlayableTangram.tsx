import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { tangramCatalogEntry } from "@/app/game-integration/tangram/tangram-catalog-entry";
import { createTangramDiagnosticSnapshot } from "@/games/tangram/diagnostics";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import { useTangramPlay } from "@/games/tangram/play/use-tangram-play";
import { createTangramPlayAttemptProgress } from "@/games/tangram/play-attempt";
import {
  createTangramPlayRecord,
  tangramPlayRecordDefinition,
} from "@/games/tangram/play-record";
import { selectTangramProblemById } from "@/games/tangram/problem-selection";
import { TangramDiagnostics } from "@/games/tangram/ui/TangramDiagnostics";
import { TangramPlay } from "@/games/tangram/ui/TangramPlay";

type PlayableTangramProps = {
  difficulty: TangramDifficulty;
  problemId: ProblemId;
};

export function PlayableTangram({
  difficulty,
  problemId,
}: PlayableTangramProps) {
  const requestedProblem = useRequestedProblem(
    selectTangramProblemById,
    difficulty,
    problemId,
  );
  const play = useTangramPlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: tangramCatalogEntry,
    play,
    playRecordDefinition: tangramPlayRecordDefinition,
    createPlayRecord: createTangramPlayRecord,
    createPlayAttemptProgress: createTangramPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createTangramDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <TangramPlay
        {...screenProps}
        problem={play.session.problem}
        puzzleState={play.session.puzzleState}
        operation={play.operation}
        onTapPiece={play.tapPiece}
        onFlipPiece={play.flipPiece}
        onDropPiece={play.dropPiece}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <TangramDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
