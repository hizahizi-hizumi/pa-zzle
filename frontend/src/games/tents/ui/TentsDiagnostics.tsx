import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { TentsDiagnosticSnapshot } from "@/games/tents/diagnostics";

type TentsDiagnosticsProps = {
  snapshot: TentsDiagnosticSnapshot;
  onClose: () => void;
};

export function TentsDiagnostics({ snapshot, onClose }: TentsDiagnosticsProps) {
  const { seed, generatorVersion, conditions } = snapshot.problemIdentity;
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={seed}
      generatorVersion={generatorVersion}
      generationConditions={`${conditions.size}×${conditions.size}・木${conditions.treeCount}本・${conditions.treePlacement}`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
