import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { NurikabeDiagnosticSnapshot } from "@/games/nurikabe/diagnostics";

type NurikabeDiagnosticsProps = {
  snapshot: NurikabeDiagnosticSnapshot;
  onClose: () => void;
};

export function NurikabeDiagnostics({
  snapshot,
  onClose,
}: NurikabeDiagnosticsProps) {
  const { width, height } = snapshot.problemIdentity.conditions;
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`${width}×${height}`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
