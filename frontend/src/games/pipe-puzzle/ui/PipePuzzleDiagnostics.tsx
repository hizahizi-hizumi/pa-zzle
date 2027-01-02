import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { PipePuzzleDiagnosticSnapshot } from "@/games/pipe-puzzle/diagnostics";

type PipePuzzleDiagnosticsProps = {
  snapshot: PipePuzzleDiagnosticSnapshot;
  onClose: () => void;
};

export function PipePuzzleDiagnostics({
  snapshot,
  onClose,
}: PipePuzzleDiagnosticsProps) {
  const { columns, rows } = snapshot.problemIdentity.conditions;

  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`${rows}行×${columns}列`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
