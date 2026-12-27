import { loopPuzzleCatalogEntry } from "@/app/game-integration/loop-puzzle/loop-puzzle-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createLoopPuzzleDiagnosticSnapshot } from "@/games/loop-puzzle/diagnostics";
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import {
  type LoopPuzzleResult,
  useLoopPuzzlePlay,
} from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import { createLoopPuzzlePlayAttemptProgress } from "@/games/loop-puzzle/play-attempt";
import {
  createLoopPuzzlePlayRecord,
  loopPuzzlePlayRecordDefinition,
} from "@/games/loop-puzzle/play-record";
import type { LoopPuzzleProblemIdentity } from "@/games/loop-puzzle/problem/problem";
import { selectLoopPuzzleProblemById } from "@/games/loop-puzzle/problem-selection";
import { LoopPuzzleDiagnostics } from "@/games/loop-puzzle/ui/LoopPuzzleDiagnostics";
import { LoopPuzzlePlay } from "@/games/loop-puzzle/ui/LoopPuzzlePlay";
import type { ProblemId } from "@/games/problem-id";

type PlayableLoopPuzzleProps = {
  difficulty: LoopPuzzleDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    LoopPuzzleDifficulty,
    LoopPuzzleProblemIdentity,
    LoopPuzzleResult
  >,
) {
  return createLoopPuzzlePlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableLoopPuzzle({
  difficulty,
  problemId,
}: PlayableLoopPuzzleProps) {
  const requestedProblem = useRequestedProblem(
    selectLoopPuzzleProblemById,
    difficulty,
    problemId,
  );
  const play = useLoopPuzzlePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: loopPuzzleCatalogEntry,
    play,
    playRecordDefinition: loopPuzzlePlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createLoopPuzzlePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createLoopPuzzleDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <LoopPuzzlePlay
        {...screenProps}
        board={play.board}
        edgeStates={play.edgeStates}
        boardStatus={play.boardStatus}
        operations={play.operations}
        canUndo={play.canUndo}
        inputMode={play.inputMode}
        onToggleCrossInput={play.toggleCrossInput}
        onCycleEdge={play.cycleEdge}
        onBeginStroke={play.beginStroke}
        onMoveStroke={play.moveStroke}
        onEndStroke={play.endStroke}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <LoopPuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
