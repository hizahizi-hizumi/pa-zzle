import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { iceFloorMazeCatalogEntry } from "@/app/game-integration/ice-floor-maze/ice-floor-maze-catalog-entry";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createIceFloorMazeDiagnosticSnapshot } from "@/games/ice-floor-maze/diagnostics";
import type { IceFloorMazeDifficulty } from "@/games/ice-floor-maze/difficulty";
import { useIceFloorMazePlay } from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import { createIceFloorMazePlayAttemptProgress } from "@/games/ice-floor-maze/play-attempt";
import {
  createIceFloorMazePlayRecord,
  iceFloorMazePlayRecordDefinition,
} from "@/games/ice-floor-maze/play-record";
import { selectIceFloorMazeProblemById } from "@/games/ice-floor-maze/problem-selection";
import { IceFloorMazeDiagnostics } from "@/games/ice-floor-maze/ui/IceFloorMazeDiagnostics";
import { IceFloorMazePlay } from "@/games/ice-floor-maze/ui/IceFloorMazePlay";

type PlayableIceFloorMazeProps = {
  difficulty: IceFloorMazeDifficulty;
  problemId: ProblemId;
};

export function PlayableIceFloorMaze({
  difficulty,
  problemId,
}: PlayableIceFloorMazeProps) {
  const requestedProblem = useRequestedProblem(
    selectIceFloorMazeProblemById,
    difficulty,
    problemId,
  );
  const play = useIceFloorMazePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: iceFloorMazeCatalogEntry,
    play,
    playRecordDefinition: iceFloorMazePlayRecordDefinition,
    createPlayRecord: createIceFloorMazePlayRecord,
    createPlayAttemptProgress: createIceFloorMazePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createIceFloorMazeDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <IceFloorMazePlay
        {...screenProps}
        board={play.board}
        cells={play.cells}
        blocks={play.blocks}
        goal={play.goal}
        position={play.position}
        moveCount={play.moveCount}
        isTrapped={play.isTrapped}
        lastSlide={play.lastSlide}
        blockedInput={play.blockedInput}
        onSlide={play.slide}
        canUndo={play.canUndo}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <IceFloorMazeDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
