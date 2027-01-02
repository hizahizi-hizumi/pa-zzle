import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { PegSolitaireDiagnosticSnapshot } from "@/games/peg-solitaire/diagnostics";

type PegSolitaireDiagnosticsProps = {
  snapshot: PegSolitaireDiagnosticSnapshot;
  onClose: () => void;
};

export function PegSolitaireDiagnostics({
  snapshot,
  onClose,
}: PegSolitaireDiagnosticsProps) {
  const { pegCount } = snapshot.problemIdentity.conditions;

  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`ペグ ${pegCount}個`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
