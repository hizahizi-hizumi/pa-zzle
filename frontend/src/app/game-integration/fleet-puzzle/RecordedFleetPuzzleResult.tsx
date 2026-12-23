import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createFleetPuzzleDiagnosticSnapshot } from "@/games/fleet-puzzle/diagnostics";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import type { FleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import type { FleetPuzzleProblemIdentity } from "@/games/fleet-puzzle/problem/problem";
import { FleetPuzzleDiagnostics } from "@/games/fleet-puzzle/ui/FleetPuzzleDiagnostics";
import { FleetPuzzleResultScreen } from "@/games/fleet-puzzle/ui/result/FleetPuzzleResultScreen";

type RecordedFleetPuzzleResultProps = RecordedGameResultProps<
  FleetPuzzleDifficulty,
  FleetPuzzleProblemIdentity,
  FleetPuzzleResult
>;

export function RecordedFleetPuzzleResult(
  props: RecordedFleetPuzzleResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createFleetPuzzleDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <FleetPuzzleResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <FleetPuzzleDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
