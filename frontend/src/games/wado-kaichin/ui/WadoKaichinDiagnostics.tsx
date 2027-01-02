import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { WadoKaichinDiagnosticSnapshot } from "@/games/wado-kaichin/diagnostics";

type WadoKaichinDiagnosticsProps = {
  snapshot: WadoKaichinDiagnosticSnapshot;
  onClose: () => void;
};

export function WadoKaichinDiagnostics({
  snapshot,
  onClose,
}: WadoKaichinDiagnosticsProps) {
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions="なし"
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
