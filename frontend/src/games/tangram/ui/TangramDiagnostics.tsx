import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { TangramDiagnosticSnapshot } from "@/games/tangram/diagnostics";

type TangramDiagnosticsProps = {
  snapshot: TangramDiagnosticSnapshot;
  onClose: () => void;
};

export function TangramDiagnostics({
  snapshot,
  onClose,
}: TangramDiagnosticsProps) {
  const { generatorVersion, seed, conditions } = snapshot.problemIdentity;
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={seed}
      generatorVersion={generatorVersion}
      generationConditions={`始めの向き ${conditions.initialOrientations}`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
