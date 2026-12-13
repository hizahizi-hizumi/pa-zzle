import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { SolitaireDiagnosticSnapshot } from "@/games/solitaire/diagnostics";

type SolitaireDiagnosticsProps = {
  snapshot: SolitaireDiagnosticSnapshot;
  onClose: () => void;
};

export function SolitaireDiagnostics({
  snapshot,
  onClose,
}: SolitaireDiagnosticsProps) {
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
