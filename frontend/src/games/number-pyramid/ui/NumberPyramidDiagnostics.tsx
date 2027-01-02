import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { NumberPyramidDiagnosticSnapshot } from "@/games/number-pyramid/diagnostics";

type NumberPyramidDiagnosticsProps = {
  snapshot: NumberPyramidDiagnosticSnapshot;
  onClose: () => void;
};

export function NumberPyramidDiagnostics({
  snapshot,
  onClose,
}: NumberPyramidDiagnosticsProps) {
  const { baseSize, clueCount } = snapshot.problemIdentity.conditions;

  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`下の段 ${baseSize}マス / 最初の数 ${clueCount}個`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
