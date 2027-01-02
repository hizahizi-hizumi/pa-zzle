import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { numberPyramidCatalogEntry } from "@/app/game-integration/number-pyramid/number-pyramid-catalog-entry";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createNumberPyramidDiagnosticSnapshot } from "@/games/number-pyramid/diagnostics";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import { useNumberPyramidPlay } from "@/games/number-pyramid/play/use-number-pyramid-play";
import { createNumberPyramidPlayAttemptProgress } from "@/games/number-pyramid/play-attempt";
import {
  createNumberPyramidPlayRecord,
  numberPyramidPlayRecordDefinition,
} from "@/games/number-pyramid/play-record";
import { selectNumberPyramidProblemById } from "@/games/number-pyramid/problem-selection";
import { NumberPyramidDiagnostics } from "@/games/number-pyramid/ui/NumberPyramidDiagnostics";
import { NumberPyramidPlay } from "@/games/number-pyramid/ui/NumberPyramidPlay";

type PlayableNumberPyramidProps = {
  difficulty: NumberPyramidDifficulty;
  problemId: ProblemId;
};

export function PlayableNumberPyramid({
  difficulty,
  problemId,
}: PlayableNumberPyramidProps) {
  const requestedProblem = useRequestedProblem(
    selectNumberPyramidProblemById,
    difficulty,
    problemId,
  );
  const play = useNumberPyramidPlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: numberPyramidCatalogEntry,
    play,
    playRecordDefinition: numberPyramidPlayRecordDefinition,
    createPlayRecord: createNumberPyramidPlayRecord,
    createPlayAttemptProgress: createNumberPyramidPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createNumberPyramidDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <NumberPyramidPlay
        {...screenProps}
        clues={play.clues}
        board={play.board}
        memos={play.memos}
        sumCellIndices={play.sumCellIndices}
        selectedCellIndex={play.selectedCellIndex}
        violations={play.violations}
        inputMode={play.inputMode}
        inputDigits={play.inputDigits}
        correctionCount={play.correctionCount}
        canErase={play.canErase}
        operation={play.operation}
        onSelectCell={play.selectCell}
        onInputDigit={play.inputDigit}
        onErase={play.erase}
        onToggleMemoInput={play.toggleMemoInput}
        canUndo={play.canUndo}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <NumberPyramidDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
