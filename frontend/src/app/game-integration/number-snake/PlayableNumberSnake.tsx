import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { numberSnakeCatalogEntry } from "@/app/game-integration/number-snake/number-snake-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createNumberSnakeDiagnosticSnapshot } from "@/games/number-snake/diagnostics";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import {
  type NumberSnakeResult,
  useNumberSnakePlay,
} from "@/games/number-snake/play/use-number-snake-play";
import { createNumberSnakePlayAttemptProgress } from "@/games/number-snake/play-attempt";
import {
  createNumberSnakePlayRecord,
  numberSnakePlayRecordDefinition,
} from "@/games/number-snake/play-record";
import type { NumberSnakeProblemIdentity } from "@/games/number-snake/problem/problem";
import { selectNumberSnakeProblemById } from "@/games/number-snake/problem-selection";
import { NumberSnakeDiagnostics } from "@/games/number-snake/ui/NumberSnakeDiagnostics";
import { NumberSnakePlay } from "@/games/number-snake/ui/NumberSnakePlay";

type PlayableNumberSnakeProps = {
  difficulty: NumberSnakeDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    NumberSnakeDifficulty,
    NumberSnakeProblemIdentity,
    NumberSnakeResult
  >,
) {
  return createNumberSnakePlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableNumberSnake({
  difficulty,
  problemId,
}: PlayableNumberSnakeProps) {
  const requestedProblem = useRequestedProblem(
    selectNumberSnakeProblemById,
    difficulty,
    problemId,
  );
  const play = useNumberSnakePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: numberSnakeCatalogEntry,
    play,
    playRecordDefinition: numberSnakePlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createNumberSnakePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createNumberSnakeDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <NumberSnakePlay
        {...screenProps}
        board={play.board}
        numbers={play.numbers}
        selectedNumber={play.selectedNumber}
        correctionCount={play.correctionCount}
        traceBlockedByNumber={play.traceBlockedByNumber}
        operation={play.operation}
        canUndo={play.canUndo}
        onPressCell={play.pressCell}
        onBeginTrace={play.beginTrace}
        onExtendTrace={play.extendTrace}
        onEndTrace={play.endTrace}
        onSelectNumber={play.selectNumber}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <NumberSnakeDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
