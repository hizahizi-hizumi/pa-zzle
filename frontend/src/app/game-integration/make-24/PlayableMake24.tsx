import { make24CatalogEntry } from "@/app/game-integration/make-24/make-24-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createMake24DiagnosticSnapshot } from "@/games/make-24/diagnostics";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import { useMake24FormulaPlay } from "@/games/make-24/play/use-make-24-formula-play";
import type { Make24Result } from "@/games/make-24/play/use-make-24-play";
import { createMake24PlayAttemptProgress } from "@/games/make-24/play-attempt";
import {
  createMake24PlayRecord,
  make24PlayRecordDefinition,
} from "@/games/make-24/play-record";
import type { Make24ProblemIdentity } from "@/games/make-24/problem/problem";
import { selectMake24ProblemById } from "@/games/make-24/problem-selection";
import { Make24Diagnostics } from "@/games/make-24/ui/Make24Diagnostics";
import { Make24FormulaPlay } from "@/games/make-24/ui/Make24FormulaPlay";
import type { ProblemId } from "@/games/problem-id";

type PlayableMake24Props = {
  difficulty: Make24Difficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    Make24Difficulty,
    Make24ProblemIdentity,
    Make24Result
  >,
) {
  return createMake24PlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableMake24({ difficulty, problemId }: PlayableMake24Props) {
  const requestedProblem = useRequestedProblem(
    selectMake24ProblemById,
    difficulty,
    problemId,
  );
  const play = useMake24FormulaPlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: make24CatalogEntry,
    play,
    playRecordDefinition: make24PlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createMake24PlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createMake24DiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <Make24FormulaPlay
        {...screenProps}
        numbers={play.session.problem.numbers}
        formula={play.formula}
        pendingDigits={play.pendingDigits}
        evaluation={play.evaluation}
        refusal={play.refusal}
        onInsertToken={play.insertToken}
        onTypeDigit={play.typeDigit}
        onDeleteToken={play.deleteToken}
        onMoveCaret={play.moveCaret}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <Make24Diagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
