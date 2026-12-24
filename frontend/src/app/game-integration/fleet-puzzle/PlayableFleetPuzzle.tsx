import { fleetPuzzleCatalogEntry } from "@/app/game-integration/fleet-puzzle/fleet-puzzle-catalog-entry";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createFleetPuzzleDiagnosticSnapshot } from "@/games/fleet-puzzle/diagnostics";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import {
  type FleetPuzzleResult,
  useFleetPuzzlePlay,
} from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { createFleetPuzzlePlayAttemptProgress } from "@/games/fleet-puzzle/play-attempt";
import {
  createFleetPuzzlePlayRecord,
  fleetPuzzlePlayRecordDefinition,
} from "@/games/fleet-puzzle/play-record";
import type { FleetPuzzleProblemIdentity } from "@/games/fleet-puzzle/problem/problem";
import { selectFleetPuzzleProblemById } from "@/games/fleet-puzzle/problem-selection";
import { FleetPuzzleDiagnostics } from "@/games/fleet-puzzle/ui/FleetPuzzleDiagnostics";
import { FleetPuzzlePlay } from "@/games/fleet-puzzle/ui/FleetPuzzlePlay";
import type { ProblemId } from "@/games/problem-id";

type PlayableFleetPuzzleProps = {
  difficulty: FleetPuzzleDifficulty;
  problemId: ProblemId;
};

function createPlayRecord(
  completed: CompletedGamePlay<
    FleetPuzzleDifficulty,
    FleetPuzzleProblemIdentity,
    FleetPuzzleResult
  >,
) {
  return createFleetPuzzlePlayRecord({
    ...completed,
    workload: completed.result.workload,
  });
}

export function PlayableFleetPuzzle({
  difficulty,
  problemId,
}: PlayableFleetPuzzleProps) {
  const requestedProblem = useRequestedProblem(
    selectFleetPuzzleProblemById,
    difficulty,
    problemId,
  );
  const play = useFleetPuzzlePlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: fleetPuzzleCatalogEntry,
    play,
    playRecordDefinition: fleetPuzzlePlayRecordDefinition,
    createPlayRecord,
    createPlayAttemptProgress: createFleetPuzzlePlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createFleetPuzzleDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <FleetPuzzlePlay
        {...screenProps}
        board={play.board}
        marks={play.marks}
        committedMarks={play.committedMarks}
        selectedMark={play.selectedMark}
        operation={play.operation}
        shipDecision={play.shipDecision}
        retractedShipCount={play.retractedShipCount}
        canUndo={play.canUndo}
        boardRevision={play.boardRevision}
        onSelectMark={play.selectMark}
        onTraceStroke={play.traceStroke}
        onEndStroke={play.endStroke}
        onCancelStroke={play.cancelStroke}
        onPressLine={play.pressLine}
        onUndo={play.undo}
        canRestart={play.canRestart}
        onRestart={play.restart}
      />
      {diagnostics.snapshot && (
        <FleetPuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}

export const _private = { createPlayRecord };
