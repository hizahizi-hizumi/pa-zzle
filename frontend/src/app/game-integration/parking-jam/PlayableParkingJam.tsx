import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { parkingJamCatalogEntry } from "@/app/game-integration/parking-jam/parking-jam-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createParkingJamDiagnosticSnapshot } from "@/games/parking-jam/diagnostics";
import type { ParkingJamDifficulty } from "@/games/parking-jam/difficulty";
import {
  type ParkingJamResult,
  useParkingJamPlay,
} from "@/games/parking-jam/play/use-parking-jam-play";
import { createParkingJamPlayAttemptProgress } from "@/games/parking-jam/play-attempt";
import {
  createParkingJamPlayRecord,
  parkingJamPlayRecordDefinition,
} from "@/games/parking-jam/play-record";
import type { ParkingJamProblemIdentity } from "@/games/parking-jam/problem/problem";
import { selectParkingJamProblemById } from "@/games/parking-jam/problem-selection";
import { ParkingJamDiagnostics } from "@/games/parking-jam/ui/ParkingJamDiagnostics";
import { ParkingJamPlay } from "@/games/parking-jam/ui/ParkingJamPlay";

type PlayableParkingJamProps = {
  difficulty: ParkingJamDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    ParkingJamDifficulty,
    ParkingJamProblemIdentity,
    ParkingJamResult
  >,
) {
  return createParkingJamPlayRecord({
    ...completed,
    speedReference: completed.result.speedReference,
  });
}

export function PlayableParkingJam({
  difficulty,
  problemId,
}: PlayableParkingJamProps) {
  const requestedProblem = useRequestedProblem(
    selectParkingJamProblemById,
    difficulty,
    problemId,
  );
  const play = useParkingJamPlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: parkingJamCatalogEntry,
    play,
    playRecordDefinition: parkingJamPlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createParkingJamPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createParkingJamDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <ParkingJamPlay
        {...screenProps}
        board={play.board}
        state={play.state}
        selectedVehicleId={play.selectedVehicleId}
        operation={play.operation}
        failedMoveCount={play.failedMoveCount}
        undoCount={play.undoCount}
        canUndo={play.canUndo}
        canRestart={play.canRestart}
        onSelectVehicle={play.selectVehicle}
        onMove={play.attemptMove}
        onUndo={play.undo}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <ParkingJamDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
