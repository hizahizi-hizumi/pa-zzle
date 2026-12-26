import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { shikakuCatalogEntry } from "@/app/game-integration/shikaku/shikaku-catalog-entry";
import type { ProblemId } from "@/games/problem-id";
import { createShikakuDiagnosticSnapshot } from "@/games/shikaku/diagnostics";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import {
  type ShikakuResult,
  useShikakuPlay,
} from "@/games/shikaku/play/use-shikaku-play";
import { createShikakuPlayAttemptProgress } from "@/games/shikaku/play-attempt";
import {
  createShikakuPlayRecord,
  shikakuPlayRecordDefinition,
} from "@/games/shikaku/play-record";
import type { ShikakuProblemIdentity } from "@/games/shikaku/problem/problem";
import { selectShikakuProblemById } from "@/games/shikaku/problem-selection";
import { ShikakuDiagnostics } from "@/games/shikaku/ui/ShikakuDiagnostics";
import { ShikakuPlay } from "@/games/shikaku/ui/ShikakuPlay";

type PlayableShikakuProps = {
  difficulty: ShikakuDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    ShikakuDifficulty,
    ShikakuProblemIdentity,
    ShikakuResult
  >,
) {
  return createShikakuPlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableShikaku({
  difficulty,
  problemId,
}: PlayableShikakuProps) {
  const requestedProblem = useRequestedProblem(
    selectShikakuProblemById,
    difficulty,
    problemId,
  );
  const play = useShikakuPlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: shikakuCatalogEntry,
    play,
    playRecordDefinition: shikakuPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createShikakuPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createShikakuDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <ShikakuPlay
        {...screenProps}
        board={play.session.problem.board}
        rectangles={play.rectangles}
        history={play.session.history}
        operation={play.operation}
        canUndo={play.canUndo}
        onDrawRectangle={play.drawRectangle}
        onRemoveRectangle={play.removeRectangle}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <ShikakuDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
