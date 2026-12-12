import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LightUpDiagnosticSnapshot } from "@/games/light-up/diagnostics";
import type { LightUpGenerationConditions } from "@/games/light-up/problem/problem";

type LightUpDiagnosticsProps = {
  snapshot: LightUpDiagnosticSnapshot;
  onClose: () => void;
};

function formatGenerationConditions({
  size,
}: LightUpGenerationConditions): string {
  return `${size}×${size}`;
}

export function LightUpDiagnostics({
  snapshot,
  onClose,
}: LightUpDiagnosticsProps) {
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={formatGenerationConditions(
        snapshot.problemIdentity.conditions,
      )}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
