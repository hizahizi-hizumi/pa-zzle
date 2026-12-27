import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LineConnectDiagnosticSnapshot } from "@/games/line-connect/diagnostics";

type LineConnectDiagnosticsProps = {
  snapshot: LineConnectDiagnosticSnapshot;
  onClose: () => void;
};

export function LineConnectDiagnostics({
  snapshot,
  onClose,
}: LineConnectDiagnosticsProps) {
  const { seed, generatorVersion, conditions } = snapshot.problemIdentity;
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={seed}
      generatorVersion={generatorVersion}
      generationConditions={`${conditions.height}行×${conditions.width}列 / 線 ${conditions.lineCount}本`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
