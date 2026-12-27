import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { KotobaAteDiagnosticSnapshot } from "@/games/kotoba-ate/diagnostics";

type KotobaAteDiagnosticsProps = {
  snapshot: KotobaAteDiagnosticSnapshot;
  onClose: () => void;
};

export function KotobaAteDiagnostics({
  snapshot,
  onClose,
}: KotobaAteDiagnosticsProps) {
  const { generatorVersion, seed } = snapshot.problemIdentity;
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={seed}
      generatorVersion={generatorVersion}
      generationConditions="なし"
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
