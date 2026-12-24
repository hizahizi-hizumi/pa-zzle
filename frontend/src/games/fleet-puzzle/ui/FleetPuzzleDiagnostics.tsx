import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { FleetPuzzleDiagnosticSnapshot } from "@/games/fleet-puzzle/diagnostics";

type FleetPuzzleDiagnosticsProps = {
  snapshot: FleetPuzzleDiagnosticSnapshot;
  onClose: () => void;
};

export function FleetPuzzleDiagnostics({
  snapshot,
  onClose,
}: FleetPuzzleDiagnosticsProps) {
  const { size } = snapshot.problemIdentity.conditions;
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`${size}×${size}`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
