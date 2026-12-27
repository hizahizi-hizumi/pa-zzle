import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { PackingPuzzleDiagnosticSnapshot } from "@/games/packing-puzzle/diagnostics";

type PackingPuzzleDiagnosticsProps = {
  snapshot: PackingPuzzleDiagnosticSnapshot;
  onClose: () => void;
};

export function PackingPuzzleDiagnostics({
  snapshot,
  onClose,
}: PackingPuzzleDiagnosticsProps) {
  const { generatorVersion, seed, conditions } = snapshot.problemIdentity;
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={seed}
      generatorVersion={generatorVersion}
      generationConditions={`始めの向き ${conditions.initialRotations.join("・")}`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
