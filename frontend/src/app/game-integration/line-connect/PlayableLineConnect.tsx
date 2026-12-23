import { lineConnectCatalogEntry } from "@/app/game-integration/line-connect/line-connect-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { createLineConnectDiagnosticSnapshot } from "@/games/line-connect/diagnostics";
import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import {
  type LineConnectResult,
  useLineConnectPlay,
} from "@/games/line-connect/play/use-line-connect-play";
import { createLineConnectPlayAttemptProgress } from "@/games/line-connect/play-attempt";
import {
  createLineConnectPlayRecord,
  lineConnectPlayRecordDefinition,
} from "@/games/line-connect/play-record";
import type { LineConnectProblemIdentity } from "@/games/line-connect/problem/problem";
import { selectLineConnectProblemById } from "@/games/line-connect/problem-selection";
import { LineConnectDiagnostics } from "@/games/line-connect/ui/LineConnectDiagnostics";
import { LineConnectPlay } from "@/games/line-connect/ui/LineConnectPlay";
import type { ProblemId } from "@/games/problem-id";

type PlayableLineConnectProps = {
  difficulty: LineConnectDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    LineConnectDifficulty,
    LineConnectProblemIdentity,
    LineConnectResult
  >,
) {
  return createLineConnectPlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableLineConnect({
  difficulty,
  problemId,
}: PlayableLineConnectProps) {
  const requestedProblem = selectLineConnectProblemById(difficulty, problemId);
  if (requestedProblem === null)
    throw new Error("指定された問題を復元できません");
  const play = useLineConnectPlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: lineConnectCatalogEntry,
    play,
    playRecordDefinition: lineConnectPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createLineConnectPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createLineConnectDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <LineConnectPlay
        {...screenProps}
        board={play.board}
        drawing={play.drawing}
        notice={play.notice}
        rerouteCount={play.rerouteCount}
        undoCount={play.undoCount}
        canUndo={play.canUndo}
        canRestart={play.canRestart}
        onBeginStroke={play.beginStroke}
        onTraceStroke={play.traceStroke}
        onEndStroke={play.endStroke}
        onCancelStroke={play.cancelStroke}
        onMoveSelection={play.moveSelection}
        onReleaseSelection={play.releaseSelection}
        onUndo={play.undo}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <LineConnectDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
