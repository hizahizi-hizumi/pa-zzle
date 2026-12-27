import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { pearlLoopCatalogEntry } from "@/app/game-integration/pearl-loop/pearl-loop-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createPearlLoopDiagnosticSnapshot } from "@/games/pearl-loop/diagnostics";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import {
  type PearlLoopResult,
  usePearlLoopPlay,
} from "@/games/pearl-loop/play/use-pearl-loop-play";
import { createPearlLoopPlayAttemptProgress } from "@/games/pearl-loop/play-attempt";
import {
  createPearlLoopPlayRecord,
  pearlLoopPlayRecordDefinition,
} from "@/games/pearl-loop/play-record";
import type { PearlLoopProblemIdentity } from "@/games/pearl-loop/problem/problem";
import { selectPearlLoopProblemById } from "@/games/pearl-loop/problem-selection";
import { PearlLoopDiagnostics } from "@/games/pearl-loop/ui/PearlLoopDiagnostics";
import { PearlLoopPlay } from "@/games/pearl-loop/ui/PearlLoopPlay";

type PlayablePearlLoopProps = {
  difficulty: PearlLoopDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    PearlLoopDifficulty,
    PearlLoopProblemIdentity,
    PearlLoopResult
  >,
) {
  return createPearlLoopPlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayablePearlLoop({
  difficulty,
  problemId,
}: PlayablePearlLoopProps) {
  const requestedProblem = useRequestedProblem(
    selectPearlLoopProblemById,
    difficulty,
    problemId,
  );
  const play = usePearlLoopPlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: pearlLoopCatalogEntry,
    play,
    playRecordDefinition: pearlLoopPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createPearlLoopPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createPearlLoopDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <PearlLoopPlay
        {...screenProps}
        board={play.board}
        edgeStates={play.edgeStates}
        boardOrigin={play.boardOrigin}
        boardStatus={play.boardStatus}
        erasingEdges={play.erasingEdges}
        canUndo={play.canUndo}
        onTapEdge={play.tapEdge}
        onCycleEdge={play.cycleEdge}
        onBeginStroke={play.beginStroke}
        onMoveStroke={play.moveStroke}
        onEndStroke={play.endStroke}
        onCancelStroke={play.cancelStroke}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <PearlLoopDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
