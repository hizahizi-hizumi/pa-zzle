import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { tsumeReversiCatalogEntry } from "@/app/game-integration/tsume-reversi/tsume-reversi-catalog-entry";
import { createTsumeReversiDiagnosticSnapshot } from "@/games/tsume-reversi/diagnostics";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import { useTsumeReversiPlay } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { createTsumeReversiPlayAttemptProgress } from "@/games/tsume-reversi/play-attempt";
import {
  createTsumeReversiPlayRecord,
  tsumeReversiPlayRecordDefinition,
} from "@/games/tsume-reversi/play-record";
import { selectTsumeReversiProblemById } from "@/games/tsume-reversi/problem-selection";
import { TsumeReversiDiagnostics } from "@/games/tsume-reversi/ui/TsumeReversiDiagnostics";
import { TsumeReversiPlay } from "@/games/tsume-reversi/ui/TsumeReversiPlay";

type PlayableTsumeReversiProps = {
  difficulty: TsumeReversiDifficulty;
  problemId: ProblemId;
};

export function PlayableTsumeReversi({
  difficulty,
  problemId,
}: PlayableTsumeReversiProps) {
  const requestedProblem = useRequestedProblem(
    selectTsumeReversiProblemById,
    difficulty,
    problemId,
  );
  const play = useTsumeReversiPlay(difficulty, requestedProblem, problemId);
  const { screenProps, diagnostics } = usePlayableGame({
    game: tsumeReversiCatalogEntry,
    play,
    playRecordDefinition: tsumeReversiPlayRecordDefinition,
    createPlayRecord: createTsumeReversiPlayRecord,
    createPlayAttemptProgress: createTsumeReversiPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createTsumeReversiDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <TsumeReversiPlay
        {...screenProps}
        board={play.board}
        phase={play.phase}
        passedSide={play.passedSide}
        lastPlacedCellIndex={play.lastPlacedCellIndex}
        operation={play.operation}
        onPlaceStone={play.placeStone}
        canUndo={play.canUndo}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <TsumeReversiDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
