import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { pegSolitaireCatalogEntry } from "@/app/game-integration/peg-solitaire/peg-solitaire-catalog-entry";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createPegSolitaireDiagnosticSnapshot } from "@/games/peg-solitaire/diagnostics";
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import { usePegSolitairePlay } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { createPegSolitairePlayAttemptProgress } from "@/games/peg-solitaire/play-attempt";
import {
  createPegSolitairePlayRecord,
  pegSolitairePlayRecordDefinition,
} from "@/games/peg-solitaire/play-record";
import { selectPegSolitaireProblemById } from "@/games/peg-solitaire/problem-selection";
import { PegSolitaireDiagnostics } from "@/games/peg-solitaire/ui/PegSolitaireDiagnostics";
import { PegSolitairePlay } from "@/games/peg-solitaire/ui/PegSolitairePlay";

type PlayablePegSolitaireProps = {
  difficulty: PegSolitaireDifficulty;
  problemId: ProblemId;
};

export function PlayablePegSolitaire({
  difficulty,
  problemId,
}: PlayablePegSolitaireProps) {
  const requestedProblem = useRequestedProblem(
    selectPegSolitaireProblemById,
    difficulty,
    problemId,
  );
  const play = usePegSolitairePlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: pegSolitaireCatalogEntry,
    play,
    playRecordDefinition: pegSolitairePlayRecordDefinition,
    createPlayRecord: createPegSolitairePlayRecord,
    createPlayAttemptProgress: createPegSolitairePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createPegSolitaireDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <PegSolitairePlay
        {...screenProps}
        board={play.board}
        pegs={play.pegs}
        selectedHoleIndex={play.selectedHoleIndex}
        operation={play.operation}
        isStuck={play.isStuck}
        onOperate={play.operate}
        canUndo={play.canUndo}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <PegSolitaireDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
