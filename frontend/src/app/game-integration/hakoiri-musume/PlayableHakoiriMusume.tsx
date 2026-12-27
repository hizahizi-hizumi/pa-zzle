import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { hakoiriMusumeCatalogEntry } from "@/app/game-integration/hakoiri-musume/hakoiri-musume-catalog-entry";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createHakoiriMusumeDiagnosticSnapshot } from "@/games/hakoiri-musume/diagnostics";
import type { HakoiriMusumeDifficulty } from "@/games/hakoiri-musume/difficulty";
import { useHakoiriMusumePlay } from "@/games/hakoiri-musume/play/use-hakoiri-musume-play";
import { createHakoiriMusumePlayAttemptProgress } from "@/games/hakoiri-musume/play-attempt";
import {
  createHakoiriMusumePlayRecord,
  hakoiriMusumePlayRecordDefinition,
} from "@/games/hakoiri-musume/play-record";
import { selectHakoiriMusumeProblemById } from "@/games/hakoiri-musume/problem-selection";
import { HakoiriMusumeDiagnostics } from "@/games/hakoiri-musume/ui/HakoiriMusumeDiagnostics";
import { HakoiriMusumePlay } from "@/games/hakoiri-musume/ui/HakoiriMusumePlay";

type PlayableHakoiriMusumeProps = {
  difficulty: HakoiriMusumeDifficulty;
  problemId: ProblemId;
};

export function PlayableHakoiriMusume({
  difficulty,
  problemId,
}: PlayableHakoiriMusumeProps) {
  const requestedProblem = useRequestedProblem(
    selectHakoiriMusumeProblemById,
    difficulty,
    problemId,
  );
  const play = useHakoiriMusumePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: hakoiriMusumeCatalogEntry,
    play,
    playRecordDefinition: hakoiriMusumePlayRecordDefinition,
    createPlayRecord: createHakoiriMusumePlayRecord,
    createPlayAttemptProgress: createHakoiriMusumePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createHakoiriMusumeDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
        workload: requestedProblem.workload,
      });
    },
  });

  return (
    <>
      <HakoiriMusumePlay
        {...screenProps}
        layout={play.layout}
        pieces={play.pieces}
        moveCount={play.moveCount}
        stepNotice={play.stepNotice}
        onMovePiece={play.movePiece}
        canUndo={play.canUndo}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <HakoiriMusumeDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
