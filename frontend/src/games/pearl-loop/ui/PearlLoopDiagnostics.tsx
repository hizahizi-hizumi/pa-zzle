import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { PearlLoopDiagnosticSnapshot } from "@/games/pearl-loop/diagnostics";

type PearlLoopDiagnosticsProps = {
  snapshot: PearlLoopDiagnosticSnapshot;
  onClose: () => void;
};

export function PearlLoopDiagnostics({
  snapshot,
  onClose,
}: PearlLoopDiagnosticsProps) {
  const { seed, generatorVersion, conditions } = snapshot.problemIdentity;
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={seed}
      generatorVersion={generatorVersion}
      generationConditions={`${conditions.rows}行×${conditions.columns}列`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
